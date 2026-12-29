import { useRef } from "react";
import type React from "react";
import { Search } from "lucide-react";
import { useTranslations } from "use-intl";
import { MenuSearch } from "@/components/menu-search";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenuButton,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { SideMain } from "./side-main";
import { Link } from "react-router";
import { CarmenLogo } from "../icons/carmen-logo";
import brandingLightUrl from "../icons/carmen-branding-light.svg";
import brandingDarkUrl from "../icons/carmen-branding-dark.svg";

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const tn = useTranslations("navbar");
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar();
  // บนมือถือ sidebar เป็นแผ่นเต็มความกว้างเสมอ ไม่มีสถานะย่อเหลือไอคอน
  const collapsed = state === "collapsed" && !isMobile;

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:px-0">
        <Link
          to="/"
          className="flex cursor-pointer items-center gap-2 group-data-[collapsible=icon]:justify-center"
        >
          <span className="group-data-[collapsible=icon]:hidden">
            <img
              src={brandingLightUrl}
              alt="Carmen Blue"
              className="h-11 w-auto dark:hidden"
            />
            <img
              src={brandingDarkUrl}
              alt="Carmen Blue"
              className="hidden h-11 w-auto dark:block"
            />
          </span>
          <span className="hidden group-data-[collapsible=icon]:block">
            <CarmenLogo size={32} />
          </span>
        </Link>
      </SidebarHeader>
      {collapsed && (
        <div className="flex justify-center px-2 pb-1">
          <SidebarMenuButton
            tooltip={tn("findMenu")}
            aria-label={tn("findMenu")}
            className="justify-center"
            onClick={() => {
              setOpen(true);
              // ช่องค้นหาเพิ่งถูก mount หลังกาง sidebar — รอเฟรมถัดไปค่อยโฟกัส
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          >
            <Search className="text-muted-foreground" aria-hidden="true" />
          </SidebarMenuButton>
        </div>
      )}
      <MenuSearch
        hidden={collapsed}
        inputRef={inputRef}
        onNavigate={() => setOpenMobile(false)}
        // sidebar ไม่มีกรอบแผงให้เส้นใต้พิงแบบในแผงแอป — ช่องค้นจึงมีกรอบของตัวเอง
        className="**:data-[slot=command-input-wrapper]:bg-field **:data-[slot=command-input-wrapper]:mx-2 **:data-[slot=command-input-wrapper]:h-8 **:data-[slot=command-input-wrapper]:rounded-md **:data-[slot=command-input-wrapper]:border **:data-[slot=command-input-wrapper]:px-2"
      >
        <SidebarContent>
          <SideMain />
        </SidebarContent>
      </MenuSearch>
      <SidebarRail />
    </Sidebar>
  );
}
