import type {Metadata} from "next";
import Link from "next/link";
import "./globals.css";
import {WorkspaceProvider} from "@/components/workspace/workspace-context";
import {WorkspaceSwitcher} from "@/components/workspace/workspace-switcher";
export const metadata:Metadata={title:"one2 — local commerce network",description:"Discover local products and services, connect with sellers, and manage your business in one2."};
export default function RootLayout({children}:{children:React.ReactNode}){
 return <html lang="en"><body><WorkspaceProvider><div className="top-workspace"><Link href="/" className="wordmark">one2</Link><WorkspaceSwitcher/></div>{children}</WorkspaceProvider></body></html>;
}
