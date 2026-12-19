import { useCallback, useEffect, useState } from "react";
import type { UseEditorResponsiveReturn } from "../types/editor.types";

const MOBILE_BREAKPOINT = 768;
const DESKTOP_BREAKPOINT = 1280;

export function useEditorResponsive(): UseEditorResponsiveReturn {
    const [width, setWidth] = useState(() =>
        typeof window !== "undefined" ? window.innerWidth : DESKTOP_BREAKPOINT
    );

    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    useEffect(() => {
        const handleResize = (): void => {
            setWidth(window.innerWidth);
        };

        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const isMobile = width < MOBILE_BREAKPOINT;
    const isTablet = width >= MOBILE_BREAKPOINT &&
        width < DESKTOP_BREAKPOINT;
    const isDesktop = width >= DESKTOP_BREAKPOINT;

    const showSidebar = !isMobile && isSidebarOpen;

    const toggleSidebar = useCallback((): void => {
        setIsSidebarOpen((current) => !current);
    }, []);

    const closeSidebar = useCallback((): void => {
        setIsSidebarOpen(false);
    }, []);

    const openSidebar = useCallback((): void => {
        setIsSidebarOpen(true);
    }, []);

    return {
        isMobile,
        isTablet,
        isDesktop,
        showSidebar,
        toggleSidebar,
        closeSidebar,
        openSidebar,
    };
}
