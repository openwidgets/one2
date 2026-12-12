import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { WorkspaceProvider } from "@/components/workspace/workspace-context";
import { WorkspaceSwitcher } from "@/components/workspace/workspace-switcher";
import { AppNavigation } from "@/components/navigation/app-navigation";

export const metadata: Metadata = {
  title: "one2.app — one workspace for your business",
  description: "Discover, sell and manage your business from one connected workspace.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WorkspaceProvider>
          <header className="app-header">
            <Link href="/" className="wordmark" aria-label="one2.app home">one2</Link>
            <WorkspaceSwitcher />
          </header>
          <AppNavigation />
          {children}
        </WorkspaceProvider>
      </body>
    </html>
  );
}
