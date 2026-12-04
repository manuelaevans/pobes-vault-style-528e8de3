import { createFileRoute } from "@tanstack/react-router";
import { authRedirectOrigin } from "@/lib/site-url";
import { Archive, Bell, ImagePlus, RotateCcw, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useCatalog, useRefreshCatalog, type ManagedProduct } from "@/lib/catalog";
import { PRODUCTS, allCategories, cedis } from "@/lib/products";
import { EmailDraftDialog } from "@/components/email-draft-dialog";
import type { EmailDraft } from "@/lib/email-draft";
import { sizeChoices, toggleSize } from "@/lib/product-sizes";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Products — Pobe's Vault" },
      { name: "description", content: "Manage the Pobe's Vault product catalogue." },
      { property: "og:title", content: "Products — Pobe's Vault" },
      { property: "og:description", content: "Manage the Pobe's Vault product catalogue." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProductsAdmin,
});

type Draft = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  price: string;
  old_price: string;
  images: string;
  sizes: string;
  colours: string;
  in_stock: boolean;
  badges: string;
  best_seller_rank: string;
  related_slugs: string;
  description: string;
};

const EMPTY: Draft = {
  slug: "",
  name: "",
  brand: "",
  category: "Shoes",
  price: "",
  old_price: "",
  images: "",
  sizes: "",
  colours: "",
  in_stock: true,
  badges: "",
  best_seller_rank: "",
  related_slugs: "",
  description: "",
};

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function toDraft(p: ManagedProduct): Draft {
  return {
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: String(p.price),
    old_price: p.oldPrice ? String(p.oldPrice) : "",
    images: p.images.join(", "),
    sizes: p.sizes.join(", "),
    colours: p.colours.join(", "),
    related_slugs: p.relatedSlugs ? p.relatedSlugs.join(", ") : "",
    in_stock: p.inStock,
    badges: p.badges.join(", "),
    best_seller_rank: p.bestSellerRank ? String(p.bestSellerRank) : "",
    description: p.description,
  };
}

function ProductsAdmin() {
  const { managed, usingFallback } = useCatalog();
  const refresh = useRefreshCatalog();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<EmailDraft | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const input =
    "h-11 w-full rounded-sm border border-border bg-card px-3 text-sm text-foreground focus:border-gold focus:outline-none";

  const importStarter = async () => {
    setBusy(true);
    const rows = PRODUCTS.map((p) => ({
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: p.category,
      price: p.price,
      old_price: p.oldPrice ?? null,
      images: p.images,
      sizes: p.sizes,
      colours: p.colours,
      in_stock: p.inStock,
      badges: p.badges,
      best_seller_rank: p.bestSellerRank ?? null,
      added_index: p.addedIndex,
      related_slugs: p.relatedSlugs ?? [],
      description: p.description,
    }));
    const { error } = await supabase.from("products").upsert(rows, { onConflict: "slug" });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Imported ${rows.length} products`);
    refresh();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const slug = draft.slug.trim() || slugify(draft.name);
    if (!draft.name.trim() || !slug) {
      toast.error("Name is required");
      return;
    }
    const payload = {
      slug,
      name: draft.name.trim(),
      brand: draft.brand.trim(),
      category: draft.category,
      price: Number(draft.price) || 0,
      old_price: draft.old_price ? Number(draft.old_price) : null,
      images: list(draft.images),
      sizes: list(draft.sizes),
      colours: list(draft.colours),
      related_slugs: list(draft.related_slugs),
      in_stock: draft.in_stock,
      badges: list(draft.badges),
      description: draft.description,
    };
    setBusy(true);
    const res = editing
      ? await supabase.from("products").update(payload).eq("id", editing)
      : await supabase
          .from("products")
          .insert({ ...payload, added_index: managed.length + 100 });
    setBusy(false);
    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    toast.success(editing ? "Product updated" : "Product added");
    setDraft(null);
    setEditing(null);
    setCustomSize("");
    setCustomCategory("");
    refresh();
  };

  const addCustomSize = () => {
    if (!draft) return;
    const size = customSize.trim();
    if (!size) return;
    const selected = list(draft.sizes);
    if (!selected.some((current) => current.toLowerCase() === size.toLowerCase())) {
      setDraft({ ...draft, sizes: [...selected, size].join(", ") });
    }
    setCustomSize("");
  };

  const addCustomCategory = () => {
    if (!draft) return;
    const category = customCategory.trim();
    if (!category) return;
    const existing = allCategories(managed).find(
      (current) => current.toLowerCase() === category.toLowerCase(),
    );
    setDraft({ ...draft, category: existing ?? category });
    setCustomCategory("");
  };

  const uploadPhotos = async (files: FileList | null) => {
    if (!draft || !files?.length) return;
    const selected = Array.from(files);
    const invalid = selected.find((file) => !file.type.startsWith("image/") || file.size > 10 * 1024 * 1024);
    if (invalid) {
      toast.error("Choose image files smaller than 10 MB each");
      return;
    }

    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of selected) {
        const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = `${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("product-images").upload(path, file, {
          cacheControl: "31536000",
          contentType: file.type,
        });
        if (error) throw error;
        const { data, error: signError } = await supabase.storage
          .from("product-images")
          .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
        if (signError) throw signError;
        uploaded.push(data.signedUrl);
      }
      setDraft((current) => current ? { ...current, images: [...list(current.images), ...uploaded].join(", ") } : current);
      toast.success(`${uploaded.length} photo${uploaded.length === 1 ? "" : "s"} uploaded`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Photos could not be uploaded");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const remove = async (p: ManagedProduct) => {
    if (!confirm(`Delete ${p.name}?`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Product deleted");
    refresh();
  };

  const draftDropAlert = async (p: ManagedProduct) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("email")
        .eq("notify_new_drops", true);
      if (error) throw new Error(error.message);
      const emails = (data ?? []).map((r) => r.email).filter(Boolean);
      if (emails.length === 0) {
        toast.info("No customers have turned on new drop notifications yet.");
        return;
      }
      const link = `${authRedirectOrigin(window.location.origin)}/product/${p.slug}`;
      const subject = `POBE'S VAULT 🆕 New drop just landed`;
      const body = [
        "POBE'S VAULT 🆕",
        "New drop just landed.",
        "Check out the latest pieces in the Vault.",
        "",
        `${p.name} — ${cedis(p.price)}`,
        `SHOP NOW → ${link}`,
      ].join("\n");
      setEmailDraft({ bcc: emails.join(","), subject, body });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load notification list");
    }
  };

  const toggleStock = async (p: ManagedProduct) => {
    const { error } = await supabase
      .from("products")
      .update({ in_stock: !p.inStock })
      .eq("id", p.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    refresh();
  };

  const toggleArchive = async (p: ManagedProduct) => {
    const archiving = !p.archivedAt;
    setArchiveBusy(p.id);
    const { error } = await supabase
      .from("products")
      .update({ archived_at: archiving ? new Date().toISOString() : null })
      .eq("id", p.id);
    setArchiveBusy(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (editing === p.id) {
      setEditing(null);
      setDraft(null);
    }
    toast.success(archiving ? `${p.name} archived and hidden from customers` : `${p.name} restored to the shop`);
    refresh();
  };

  const archivedCount = managed.filter((product) => product.archivedAt).length;

  return (
    <div className="space-y-6">
      <EmailDraftDialog draft={emailDraft} onClose={() => setEmailDraft(null)} />
      {usingFallback && (
        <div className="rounded-sm border border-gold/50 bg-card p-4">
          <h2 className="font-display text-lg">Import your current catalogue</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your database has no products yet, so the site is showing the built-in catalogue. Import
            it once and you can edit everything from here.
          </p>
          <button
            onClick={importStarter}
            disabled={busy}
            className="label-xs mt-4 rounded-sm bg-gold px-5 py-3 text-gold-foreground disabled:opacity-60"
          >
            {busy ? "Importing…" : `Import ${PRODUCTS.length} products`}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{managed.length} product(s) in the database</p>
        <button
          onClick={() => {
            setEditing(null);
            setDraft(EMPTY);
          }}
          className="label-xs rounded-sm bg-gold px-4 py-2 text-gold-foreground"
        >
          Add product
        </button>
      </div>

      {draft && (
        <form onSubmit={save} className="grid gap-3 rounded-sm border border-border bg-card p-4 sm:grid-cols-2">
          <h2 className="font-display text-lg sm:col-span-2">
            {editing ? "Edit product" : "New product"}
          </h2>
          <div className="rounded-sm border border-border p-3 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="label-xs text-muted-foreground">Product photos</p>
                <p className="mt-1 text-xs text-muted-foreground">Choose one or more photos from your gallery.</p>
              </div>
              <Button type="button" variant="gold" disabled={uploading} onClick={() => fileInput.current?.click()} className="label-xs inline-flex items-center gap-2 rounded-sm px-4 py-2">
                <ImagePlus className="h-4 w-4" /> {uploading ? "Uploading…" : "Choose photos"}
              </Button>
              <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(event) => uploadPhotos(event.target.files)} />
            </div>
            {list(draft.images).length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {list(draft.images).map((src, index) => (
                  <div key={`${src}-${index}`} className="relative aspect-square overflow-hidden rounded-sm bg-secondary">
                    <img src={src} alt={`Product preview ${index + 1}`} className="h-full w-full object-cover" />
                    <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setDraft({ ...draft, images: list(draft.images).filter((_, photoIndex) => photoIndex !== index).join(", ") })} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-background/90 text-foreground">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {(
            [
              ["name", "Name"],
              ["brand", "Brand"],
              ["price", "Price (GH₵)"],
              ["old_price", "Old price (optional)"],
              ["images", "Image links (optional when using gallery upload)"],
              ["colours", "Colours (comma separated)"],
              ["badges", "Badges (NEW, BEST SELLER, SALE, LIMITED)"],
              ["slug", "URL slug (auto from name if blank)"],
            ] as [keyof Draft, string][]
          ).map(([key, label]) => (
            <div key={key}>
              <label className="label-xs text-muted-foreground" htmlFor={key}>
                {label}
              </label>
              <input
                id={key}
                value={String(draft[key] ?? "")}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                className={input + " mt-1"}
              />
            </div>
          ))}
          <fieldset className="rounded-sm border border-border p-3 sm:col-span-2">
            <legend className="label-xs px-1 text-muted-foreground">Category</legend>
            <p className="mb-3 text-xs text-muted-foreground">Tap the category this product belongs to.</p>
            <div className="flex flex-wrap gap-2">
              {Array.from(new Set([...allCategories(managed), draft.category])).sort().map((category) => {
                const selected = draft.category === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDraft({ ...draft, category })}
                    className={`label-xs min-h-10 rounded-sm border px-4 py-2 ${
                      selected
                        ? "border-gold bg-gold text-gold-foreground"
                        : "border-border bg-card text-foreground hover:border-gold"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex max-w-sm gap-2">
              <input
                aria-label="Add another category"
                value={customCategory}
                onChange={(event) => setCustomCategory(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCustomCategory();
                  }
                }}
                placeholder="New category (optional)"
                className={input}
              />
              <Button type="button" variant="outline" onClick={addCustomCategory} className="label-xs rounded-sm px-4">
                Add
              </Button>
            </div>
          </fieldset>
          <fieldset className="rounded-sm border border-border p-3 sm:col-span-2">
            <legend className="label-xs px-1 text-muted-foreground">Sizes</legend>
            <p className="mb-3 text-xs text-muted-foreground">
              Tap every size you have. The options change to match the product category.
            </p>
            <div className="flex flex-wrap gap-2">
              {sizeChoices(draft.category, list(draft.sizes)).map((size) => {
                const selected = list(draft.sizes).includes(size);
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDraft({ ...draft, sizes: toggleSize(list(draft.sizes), size).join(", ") })}
                    className={`label-xs min-h-10 min-w-11 rounded-sm border px-3 py-2 ${
                      selected
                        ? "border-gold bg-gold text-gold-foreground"
                        : "border-border bg-card text-foreground hover:border-gold"
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{list(draft.sizes).length} size(s) selected</p>
            <div className="mt-3 flex max-w-sm gap-2">
              <input
                aria-label="Add another size"
                value={customSize}
                onChange={(event) => setCustomSize(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCustomSize();
                  }
                }}
                placeholder="Another size (optional)"
                className={input}
              />
              <Button type="button" variant="outline" onClick={addCustomSize} className="label-xs rounded-sm px-4">
                Add
              </Button>
            </div>
          </fieldset>
          <label className="mt-6 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.in_stock}
              onChange={(e) => setDraft({ ...draft, in_stock: e.target.checked })}
            />
            In stock
          </label>
          <div className="sm:col-span-2">
            <label className="label-xs text-muted-foreground" htmlFor="description">
              Description
            </label>
            <textarea
              id="description"
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="mt-1 w-full rounded-sm border border-border bg-card p-3 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <fieldset className="rounded-sm border border-border p-3 sm:col-span-2">
            <legend className="label-xs px-1 text-muted-foreground">You May Also Like</legend>
            <p className="mb-3 text-xs text-muted-foreground">Choose what appears below this product. Leave everything unchecked to show nothing.</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {managed.filter((product) => product.id !== editing).map((product) => {
                const selected = list(draft.related_slugs).includes(product.slug);
                return (
                  <label key={product.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(event) => {
                        const current = list(draft.related_slugs);
                        const next = event.target.checked
                          ? [...current, product.slug]
                          : current.filter((slug) => slug !== product.slug);
                        setDraft({ ...draft, related_slugs: next.join(", ") });
                      }}
                    />
                    <span className="truncate">{product.name}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="flex gap-2 sm:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="label-xs rounded-sm bg-gold px-5 py-3 text-gold-foreground disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save product"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setEditing(null);
              }}
              className="label-xs rounded-sm border border-border px-5 py-3"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div>
        <div className="mb-3 grid grid-cols-2 gap-2" aria-label="Product archive views">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            aria-pressed={!showArchived}
            className={`label-xs rounded-sm border px-3 py-3 ${!showArchived ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card"}`}
          >
            Available ({managed.length - archivedCount})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            aria-pressed={showArchived}
            className={`label-xs rounded-sm border px-3 py-3 ${showArchived ? "border-gold bg-gold text-gold-foreground" : "border-border bg-card"}`}
          >
            Archived ({archivedCount})
          </button>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          {showArchived
            ? "Archived products are hidden from customers. Restore them to put them back in the shop."
            : "Archive unavailable products to hide them from customers without deleting their details."}
        </p>
        <input
          type="text"
          placeholder={showArchived ? "Search archived products..." : "Search products to edit..."}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={input}
        />
      </div>

<ul className="space-y-2">
  {managed
    .filter((p) => showArchived ? Boolean(p.archivedAt) : !p.archivedAt)
    .filter((p) =>
      p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .map((p) => (
          <li
            key={p.id}
            className="flex flex-wrap items-center gap-3 rounded-sm border border-border bg-card p-3"
          >
            <span className="product-frame isolate block h-14 w-14 shrink-0 overflow-hidden rounded-sm"><img
              src={p.images[0]}
              alt={p.name}
              width={56}
              height={56}
              className="product-photo !p-1"
            /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.name}</p>
              <p className="text-xs text-muted-foreground">
                {p.category} · {cedis(p.price)} · {p.inStock ? "In stock" : "Sold out"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!p.archivedAt && (
                <>
                  <Button variant="outline" size="sm"
                    onClick={() => draftDropAlert(p)}
                    title="Draft a new drop email to customers who opted in"
                    className="label-xs inline-flex items-center gap-1 rounded-sm border border-border px-3 py-2 text-gold hover:border-gold"
                  >
                    <Bell className="h-3.5 w-3.5" /> Drop alert
                  </Button>
                  <button
                    onClick={() => toggleStock(p)}
                    className="label-xs rounded-sm border border-border px-3 py-2"
                  >
                    {p.inStock ? "Mark sold out" : "Mark in stock"}
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setEditing(p.id);
                  setDraft(toDraft(p));
                }}
                className="label-xs rounded-sm border border-border px-3 py-2 hover:border-gold"
              >
                Edit
              </button>
              <button
                onClick={() => toggleArchive(p)}
                disabled={archiveBusy === p.id}
                className="label-xs inline-flex items-center gap-1 rounded-sm border border-border px-3 py-2 hover:border-gold disabled:opacity-60"
              >
                {p.archivedAt ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                {archiveBusy === p.id ? "Saving…" : p.archivedAt ? "Restore" : "Archive"}
              </button>
              <button
                onClick={() => remove(p)}
                className="label-xs rounded-sm border border-border px-3 py-2 text-destructive"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
