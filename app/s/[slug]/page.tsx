import Link from "next/link";
import {notFound} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {EnquiryForm} from "@/components/storefront/enquiry-form";
import {StorefrontOrderForm} from "@/components/storefront/order-form";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug:string}>};
export default async function PublicStorefront({params}:Props){
 const {slug}=await params;const supabase=await createClient();
 const {data:store}=await supabase.from("storefront_profiles").select("organization_id,slug,display_name,description,city,public_contact,is_published").eq("slug",slug).eq("is_published",true).maybeSingle();
 if(!store)notFound();
 const {data:items}=await supabase.from("storefront_items").select("id,name,description,item_type,price_paise,currency_code").eq("organization_id",store.organization_id).eq("is_active",true).order("created_at",{ascending:false}).limit(100);
 return <main className="storefront"><header className="store-header"><Link href="/" className="wordmark">one2</Link><span>Seller storefront</span></header><section className="store-content"><p className="eyebrow">one2 seller</p><h1>{store.display_name}</h1>{store.city&&<p className="muted">{store.city}</p>}{store.description&&<p className="store-description">{store.description}</p>}{store.public_contact&&<p className="store-contact">Public contact: {store.public_contact}</p>}<h2>Products and services</h2><div className="product-grid">{(items||[]).map(item=><article className="product-card" key={item.id}><p className="eyebrow">{item.item_type}</p><h3>{item.name}</h3>{item.description&&<p className="muted">{item.description}</p>}<strong>₹{(item.price_paise/100).toLocaleString("en-IN",{minimumFractionDigits:2})}</strong></article>)}</div>{(!items||items.length===0)&&<p className="muted">This seller has not published any products or services yet.</p>}<StorefrontOrderForm slug={store.slug} items={(items||[]).map(item=>({id:item.id,name:item.name,description:item.description,item_type:item.item_type,price_paise:Number(item.price_paise)}))}/><EnquiryForm slug={store.slug}/><p className="store-notice">Order requests do not collect payment or reserve stock. The seller must confirm availability and payment separately.</p></section></main>;
}
