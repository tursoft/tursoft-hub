import { useState, useEffect, type MouseEvent } from "react";
import { Button } from "@design/components/ui/button";
import { Menu, X, Download, ChevronDown, FileText, FileDown, Home, User, Briefcase, Layers, Wrench, FolderKanban, Building2, Quote, GraduationCap, MapPin, History, Mail, type LucideIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@design/components/ui/dropdown-menu";
import { downloadCompactCv, downloadDetailedCv } from "@/lib/cv-download";
import { scrollToSection as jumpToSection } from "@/lib/section-settle";

const navItems = [
  { id: "hero", label: "Home" },
  { id: "about", label: "About Me" },
  { id: "experience", label: "Experience" },
  { id: "domains", label: "Domains" },
  { id: "skills", label: "Skills" },
  { id: "portfolio", label: "Portfolio" },
  { id: "customers", label: "Customers" },
  { id: "references", label: "References" },
  { id: "education", label: "Education" },
  { id: "map", label: "Map" },
  { id: "timeline", label: "Timeline" },
  { id: "contact", label: "Contact" }
];

const navIcons: Record<string, LucideIcon> = {
  hero: Home, about: User, experience: Briefcase, domains: Layers, skills: Wrench,
  portfolio: FolderKanban, customers: Building2, references: Quote, education: GraduationCap,
  map: MapPin, timeline: History, contact: Mail,
};

const Navigation = () => {
  const [activeSection, setActiveSection] = useState("hero");
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(1, window.scrollY / docHeight) : 0);
    };

    const observerOptions = {
      root: null,
      rootMargin: '-20% 0px -60% 0px',
      threshold: 0
    };

    const observerCallback = (entries: IntersectionObserverEntry[]) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const sectionId = entry.target.id;
          if (navItems.find(item => item.id === sectionId)) {
            setActiveSection(sectionId);
          }
        }
      });
    };

    const observer = new IntersectionObserver(observerCallback, observerOptions);

    navItems.forEach(item => {
      const section = document.getElementById(item.id);
      if (section) {
        observer.observe(section);
      }
    });

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      observer.disconnect();
    };
  }, []);

  // Lock page scroll behind the full-screen menu; Escape closes it. Always restored on cleanup.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isMobileMenuOpen]);

  const scrollToSection = (sectionId: string) => {
    jumpToSection(sectionId);
    setIsMobileMenuOpen(false);
  };

  // Real anchor links for crawlers and keyboard users; smooth scroll plus a clean hash for everyone else.
  const handleNavClick = (event: MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    event.preventDefault();
    scrollToSection(sectionId);
    window.history.replaceState(null, "", `#${sectionId}`);
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        isScrolled
          ? "glass border-b border-border/60 shadow-[0_8px_30px_-12px_hsl(var(--primary)/0.25)]"
          : "bg-transparent"
      }`}
    >
      {/* Scroll progress bar */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-transparent">
        <div
          className="h-full bg-gradient-to-r from-[hsl(var(--primary))] via-[hsl(var(--primary-glow))] to-[hsl(var(--accent))] transition-[width] duration-150 ease-out"
          style={{ width: `${scrollProgress * 100}%` }}
        />
      </div>

      <div className="container mx-auto px-4 md:px-6 py-1.5 md:py-3 safe-top md:pt-3">
        <div className="flex justify-between items-center">
          {/* Logo placeholder keeps layout balanced */}
          <div className="flex items-center" />

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-0.5 rounded-full px-1.5 py-1 transition-colors duration-300">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={activeSection === item.id ? "location" : undefined}
                onClick={(e) => handleNavClick(e, item.id)}
                className={`
                  relative px-3 py-2 text-[13px] font-medium uppercase tracking-wide rounded-full
                  transition-all duration-300
                  ${activeSection === item.id
                    ? "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-foreground/5"
                  }
                `}
              >
                {activeSection === item.id && (
                  <span className="absolute inset-0 rounded-full bg-gradient-to-r from-[hsl(var(--primary-variant))] to-[hsl(var(--primary))] shadow-[0_0_18px_hsl(var(--primary)/0.45)] transition-all duration-300" />
                )}
                <span className="relative z-10">{item.label}</span>
              </a>
            ))}
          </div>

          {/* Desktop Download CV Button */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="hidden lg:flex btn-shine bg-gradient-to-r from-[hsl(var(--primary-variant))] via-[hsl(var(--primary))] to-[hsl(var(--accent))] text-primary-foreground border-0 hover:shadow-[var(--shadow-glow)] transition-shadow duration-300">
                <Download className="mr-2 h-4 w-4" />
                Download CV
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="glass">
              <DropdownMenuItem onClick={() => downloadCompactCv()} className="cursor-pointer">
                <FileDown className="mr-2 h-4 w-4" />
                Compact Version
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => downloadDetailedCv()} className="cursor-pointer">
                <FileText className="mr-2 h-4 w-4" />
                Detailed Version
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Mobile Hamburger Menu Button */}
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden p-2 h-11 w-11 relative z-[95]"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label="Toggle mobile menu"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-menu"
          >
            {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </Button>
        </div>
      </div>

      {/* Mobile Menu: full-screen sheet */}
      <div
        id="mobile-menu"
        aria-hidden={!isMobileMenuOpen}
        className={`lg:hidden fixed inset-0 z-[90] h-[100dvh] overflow-y-auto bg-background/98 flex flex-col transition-opacity duration-300 ${
          isMobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none invisible"
        }`}
      >
        <div className="flex-1 container mx-auto px-4 pt-20 pb-4">
          <div className="flex flex-col">
            {navItems.map((item) => {
              const Icon = navIcons[item.id];
              const active = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={active ? "location" : undefined}
                  tabIndex={isMobileMenuOpen ? 0 : -1}
                  onClick={(e) => handleNavClick(e, item.id)}
                  className={`flex items-center gap-4 min-h-14 px-4 text-xl font-medium rounded-xl transition-colors ${
                    active
                      ? "text-primary bg-primary/10"
                      : "text-foreground/85 active:bg-foreground/10"
                  }`}
                >
                  {Icon && <Icon className="h-5 w-5 shrink-0 opacity-80" aria-hidden="true" />}
                  {item.label}
                </a>
              );
            })}
          </div>
        </div>

        {/* Pinned CV actions */}
        <div className="sticky bottom-0 border-t border-border/60 bg-background px-4 pt-3 safe-bottom grid grid-cols-2 gap-3">
          <Button
            className="h-12 text-base btn-shine bg-gradient-to-r from-[hsl(var(--primary-variant))] via-[hsl(var(--primary))] to-[hsl(var(--accent))] text-primary-foreground border-0"
            tabIndex={isMobileMenuOpen ? 0 : -1}
            onClick={() => {
              downloadCompactCv();
              setIsMobileMenuOpen(false);
            }}
          >
            <FileDown className="mr-2 h-4 w-4" />
            CV - Compact
          </Button>
          <Button
            variant="outline"
            className="h-12 text-base border-primary/50 text-primary"
            tabIndex={isMobileMenuOpen ? 0 : -1}
            onClick={() => {
              downloadDetailedCv();
              setIsMobileMenuOpen(false);
            }}
          >
            <FileText className="mr-2 h-4 w-4" />
            CV - Detailed
          </Button>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
