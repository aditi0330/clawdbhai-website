import { useEffect } from "react";

interface MetaOpts {
  title: string;
  description?: string;
  ogImage?: string;
  ogType?: string;
  canonical?: string;
  noindex?: boolean;
}

function setMeta(property: string, content: string, attr: "name" | "property" = "name") {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${property}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attr, property);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

function setLink(rel: string, href: string) {
  let tag = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!tag) {
    tag = document.createElement("link");
    tag.rel = rel;
    document.head.appendChild(tag);
  }
  tag.href = href;
}

export function usePageMeta(title: string, description?: string, opts?: Omit<MetaOpts, "title" | "description">) {
  useEffect(() => {
    document.title = title;

    const desc = description ?? "";
    if (desc) setMeta("description", desc);

    // Open Graph
    setMeta("og:title",       title,                       "property");
    setMeta("og:site_name",   "Clawdbhai Agent Marketplace", "property");
    setMeta("og:type",        opts?.ogType ?? "website",   "property");
    if (desc)            setMeta("og:description", desc, "property");
    if (opts?.ogImage)   setMeta("og:image",   opts.ogImage, "property");
    if (opts?.canonical) setMeta("og:url",     opts.canonical, "property");

    // Twitter Card
    setMeta("twitter:card",  opts?.ogImage ? "summary_large_image" : "summary");
    setMeta("twitter:title", title);
    if (desc)          setMeta("twitter:description", desc);
    if (opts?.ogImage) setMeta("twitter:image", opts.ogImage);

    // Canonical
    if (opts?.canonical) setLink("canonical", opts.canonical);

    // Robots
    if (opts?.noindex) {
      setMeta("robots", "noindex, nofollow");
    }
  }, [title, description, opts?.ogImage, opts?.ogType, opts?.canonical, opts?.noindex]);
}
