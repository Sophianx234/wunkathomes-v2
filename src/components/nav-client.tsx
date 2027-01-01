"use client";

import { ShieldAlert, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ArrowDown01Icon,
  ArrowRight01Icon,
  BitcoinTagIcon,
  Building05Icon,
  Cancel01Icon,
  CreditCardPosIcon,
  CustomerSupportIcon,
  DashboardSquare01Icon,
  FavouriteIcon,
  File01Icon,
  GlobalSearchIcon,
  Home09Icon,
  House02FreeIcons,
  House03Icon,
  Key02Icon,
  Map,
  Menu01Icon,
  OfficeChairIcon,
  Search01Icon,
  Settings01Icon,
  Store01Icon,
  UserCircleIcon,
  UserGroupIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LoginModal } from "./login-modal";
import { logoutAction } from "@/actions/user/auth.action";
import { LogoutButton } from "./logout-button";

// Update the interface to accept our precise indicator states
interface NavbarUser {
  name: string;
  email: string;
  profilePicture: string | null;
  indicators: {
    hasPaidProperty: boolean;
    verificationStatus: string;
    signaturePending: boolean;
    newSaved: boolean;
  };
}

interface NavbarClientProps {
  user: NavbarUser | null;
}

export default function NavbarClient({ user }: NavbarClientProps) {
  const isLoggedIn = !!user;


  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [propertiesHovered, setPropertiesHovered] = useState(false);
  const [exploreHovered, setExploreHovered] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollY } = useScroll();

  const profileRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleProfileMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setProfileOpen(true);
    setMenuOpen(false);
  };

  const handleProfileMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setProfileOpen(false);
    }, 140);
  };

  const toggleMenu = () => {
    setMenuOpen(!menuOpen);
    setProfileOpen(false);
  };

  const toggleProfile = () => {
    setProfileOpen(!profileOpen);
    setMenuOpen(false);
  };

  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 50);
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header
      className={`print:hidden sticky top-0 sm:h-20 z-50 transition-colors duration-300 ${
        isScrolled
          ? "bg-white border-b border-border shadow-sm"
          : "bg-background"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20 relative">
          {/* 1. Logo (Left) */}
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg z-50 group shrink-0"
          >
            <div className="relative size-10">
              <Image
                fill
                alt="WunkatHomes logo"
                src="/images/home.png"
                className="object-contain size-10 transition-transform"
              />
            </div>
            <span className="pt-2 text-primary  sm:block tracking-tight text-zinc-800">
              Wunkat<span className="text-zinc-500">Homes</span>
            </span>
          </Link>

          {/* 2. Center Navigation Links with Dropdowns */}
          <nav className="hidden md:flex items-center gap-8 font-medium text-sm h-full">
            <Link
              href="/"
              className="text-zinc-600 flex items-center gap-1.5 justify-center hover:text-zinc-900 transition"
            >
              <HugeiconsIcon icon={Home09Icon} size={18} /> Home
            </Link>

            {/* Properties Dropdown */}
            <div
              className="relative flex items-center h-full"
              onMouseEnter={() => setPropertiesHovered(true)}
              onMouseLeave={() => setPropertiesHovered(false)}
            >
              <Link
                href="/properties"
                className="text-zinc-600 flex items-center gap-1.5 justify-center hover:text-zinc-900 transition py-6"
              >
                <HugeiconsIcon icon={House02FreeIcons} size={18} />
                <span className="flex items-center gap-1">
                  Properties
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className={`transition-transform duration-200 ${propertiesHovered ? "rotate-180" : ""}`}
                  />
                </span>
              </Link>

              <AnimatePresence>
                {propertiesHovered && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-[70px] left-1/2 -translate-x-1/2 w-64 bg-white border border-zinc-200/60 shadow-sm rounded-lg overflow-hidden flex flex-col divide-y z-50"
                  >
                    <Link
                      href="/properties?type=house"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={House03Icon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      House
                    </Link>
                    <Link
                      href="/properties?type=Apartment_Building"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={Building05Icon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      Apartment
                    </Link>
                    <Link
                      href="/properties?type=land"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={Map}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      Land
                    </Link>
                    <Link
                      href="/properties?type=commercial"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={Store01Icon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      Commercial Property
                    </Link>
                    <Link
                      href="/properties?type=office"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={OfficeChairIcon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      Office Spaces
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Explore Dropdown */}
            <div
              className="relative flex items-center h-full"
              onMouseEnter={() => setExploreHovered(true)}
              onMouseLeave={() => setExploreHovered(false)}
            >
              <Link
                href="/explore"
                className="text-zinc-600 flex items-center gap-1.5 justify-center hover:text-zinc-900 transition py-6"
              >
                <HugeiconsIcon icon={GlobalSearchIcon} size={18} />
                <span className="flex items-center gap-1">
                  Explore
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={14}
                    className={`transition-transform duration-200 ${exploreHovered ? "rotate-180" : ""}`}
                  />
                </span>
              </Link>

              <AnimatePresence>
                {exploreHovered && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.2 }}
                    className="absolute top-[70px] left-1/2 -translate-x-1/2 w-48 bg-white border border-zinc-200/60 shadow-sm rounded-lg overflow-hidden flex flex-col divide-y z-50"
                  >
                    <Link
                      href="/explore?status=rent"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={Key02Icon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      For Rent
                    </Link>
                    <Link
                      href="/explore?status=sale"
                      className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon
                        icon={BitcoinTagIcon}
                        size={18}
                        className="text-zinc-400"
                      />{" "}
                      For Sale
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              href="/about"
              className="text-zinc-600 flex items-center gap-1.5 justify-center hover:text-zinc-900 transition"
            >
              <HugeiconsIcon icon={UserGroupIcon} size={18} /> About
            </Link>
          </nav>

          {/* 3. Desktop Navigation & Actions (Right) */}
          <div
            className="hidden md:flex items-center gap-4 z-50 shrink-0 relative"
            ref={profileRef}
            onMouseEnter={handleProfileMouseEnter}
            onMouseLeave={handleProfileMouseLeave}
          >
            {isLoggedIn ? (
              <>
                <button
                  type="button"
                  onClick={toggleProfile}
                  className="flex items-center gap-2 border-none pr-3 p-1.5 transition-all bg-white focus:outline-none relative cursor-pointer"
                >
                  <div className="relative">
                    {user.profilePicture ? (
                      <div className="relative size-8 rounded-full overflow-hidden border border-zinc-200/60">
                        <Image
                          src={user.profilePicture}
                          alt={user.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="bg-zinc-100/50 p-1 rounded-full text-zinc-600">
                        <HugeiconsIcon icon={UserCircleIcon} size={24} />
                      </div>
                    )}

                  </div>

                  <div className="flex flex-col ">
                    <div className="text-left text-[12px] font-medium text-zinc-900">
                      {user.name}
                    </div>
                  </div>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={15}
                    className={`text-zinc-500 transition-transform duration-200 ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Quick-Action Profile Dropdown */}
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 top-full pt-3 w-64 z-50"
                    >
                      <div className="relative bg-white border border-zinc-200/60 shadow-lg rounded-xl flex flex-col py-2">
                        {/* Arrow Pointer */}
                        <div className="absolute -top-[7px] right-8 w-[14px] h-[14px] bg-white border-l border-t border-zinc-200/60 transform rotate-45 rounded-tl-[2px] pointer-events-none" />
                        
                        <div className="relative z-10 flex flex-col">
                          <div className="px-4 py-3 border-b border-zinc-200/60 flex items-center gap-3">
                        <div className="relative size-10 rounded-full overflow-hidden border border-zinc-200/60 shrink-0">
                          {user.profilePicture ? (
                            <Image
                              src={user.profilePicture}
                              alt="Profile"
                              fill
                              className="object-cover"
                            />
                          ) : (
                            <div className="bg-zinc-100/50 w-full h-full flex items-center justify-center text-zinc-600">
                              <HugeiconsIcon icon={UserCircleIcon} size={24} />
                            </div>
                          )}
                        </div>
                        <div className="overflow-hidden">
                          <p className="font-semibold text-zinc-800 truncate">
                            {user.name}
                          </p>
                          <p className="text-sm text-zinc-500 truncate">
                            {user.email}
                          </p>
                        </div>
                      </div>

                      <div className="py-2 border-b border-zinc-200/60">
                        {/* SIGNATURE INDICATOR */}
                        <Link
                          href="/user/dashboard"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-between px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <HugeiconsIcon
                              icon={DashboardSquare01Icon}
                              size={18}
                              className="text-zinc-400"
                            />{" "}
                            My Dashboard
                          </div>
                          {user.indicators.signaturePending && (
                            <span className="size-2 bg-zinc-500 rounded-full animate-pulse shadow-sm" />
                          )}
                        </Link>

                        {/* NEW SAVED PROPERTY INDICATOR */}
                        <Link
                          href="/user/saved"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center justify-between px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                        >
                          <div className="flex items-center gap-3">
                            <HugeiconsIcon
                              icon={FavouriteIcon}
                              size={18}
                              className="text-zinc-400"
                            />{" "}
                            My Saved Homes
                          </div>
                          {user.indicators.newSaved && (
                            <span className="size-2 bg-blue-500 rounded-full shadow-sm" />
                          )}
                        </Link>



                        <Link
                          href="/user/transactions"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                        >
                          <HugeiconsIcon
                            icon={CreditCardPosIcon}
                            size={18}
                            className="text-zinc-400"
                          />{" "}
                          Payment History
                        </Link>
                      </div>

                      <div className="py-2 border-b border-zinc-200/60">
                        <Link
                          href="/user/settings"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                        >
                          <HugeiconsIcon
                            icon={Settings01Icon}
                            size={18}
                            className="text-zinc-400"
                          />{" "}
                          Account Settings
                        </Link>
                        <Link
                          href="/user/maintenance"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                        >
                          <HugeiconsIcon
                            icon={CustomerSupportIcon}
                            size={18}
                            className="text-zinc-400"
                          />{" "}
                          Help & Support
                        </Link>
                      </div>

                      <div className="py-1">
                        <form action={logoutAction} className="w-full">
                          <LogoutButton />
                        </form>
                      </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleProfile}
                  className="flex items-center gap-2 border-none pr-3 p-1.5 transition-all bg-white focus:outline-none relative cursor-pointer"
                >
                  <div className="bg-zinc-100/50 p-1 rounded-full text-zinc-600">
                    <HugeiconsIcon icon={UserCircleIcon} size={24} />
                  </div>
                  <div className="text-left text-[14px] font-medium text-zinc-900">
                    Account
                  </div>
                  <HugeiconsIcon
                    icon={ArrowDown01Icon}
                    size={15}
                    className={`text-zinc-500 transition-transform duration-200 ${
                      profileOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 top-full pt-3 w-64 z-50"
                    >
                      <div className="relative bg-white border border-zinc-200/60 shadow-lg rounded-xl flex flex-col p-2">
                        {/* Arrow Pointer */}
                        <div className="absolute -top-[7px] right-8 w-[14px] h-[14px] bg-white border-l border-t border-zinc-200/60 transform rotate-45 rounded-tl-[2px] pointer-events-none" />
                        
                        <div className="relative z-10 flex flex-col overflow-hidden rounded-[8px]">
                          <div className="pb-2 mb-2 border-b border-zinc-200/60 flex flex-col">
                            <LoginModal>
                              <button
                                onClick={() => setProfileOpen(false)}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                              >
                                <HugeiconsIcon icon={DashboardSquare01Icon} size={18} className="text-zinc-400" />
                                My Dashboard
                              </button>
                            </LoginModal>

                            <LoginModal>
                              <button
                                onClick={() => setProfileOpen(false)}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                              >
                                <HugeiconsIcon icon={FavouriteIcon} size={18} className="text-zinc-400" />
                                My Saved Homes
                              </button>
                            </LoginModal>

                            <LoginModal>
                              <button
                                onClick={() => setProfileOpen(false)}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50/50 transition"
                              >
                                <HugeiconsIcon icon={CreditCardPosIcon} size={18} className="text-zinc-400" />
                                Payment History
                              </button>
                            </LoginModal>
                          </div>
                          
                          <LoginModal>
                            <Button
                              type="button"
                              onClick={() => setProfileOpen(false)}
                              className="w-full bg-black rounded-sm hover:bg-zinc-800 text-white py-2 px-4 font-medium flex items-center gap-2 justify-center"
                            >
                              Sign In <HugeiconsIcon icon={ArrowRight01Icon} size={18} />
                            </Button>
                          </LoginModal>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </div>

          {/* 4. Mobile Controls */}
          <div className="flex items-center gap-3 md:hidden z-50">


            <motion.button
              onClick={toggleMenu}
              whileTap={{ scale: 0.9 }}
              className="text-zinc-800 focus:outline-none p-2 bg-zinc-100/50 rounded-full"
            >
              {menuOpen ? (
                <HugeiconsIcon icon={Cancel01Icon} size={20} />
              ) : (
                <HugeiconsIcon icon={Menu01Icon} size={20} />
              )}
            </motion.button>
          </div>
        </div>
      </div>

      {/* 5. Mobile Menu Dropdown */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="md:hidden bg-white border-t border-zinc-200/60 shadow-sm overflow-hidden absolute w-full top-20 left-0"
          >
            <div className="flex flex-col px-6 py-6 overflow-y-auto max-h-[calc(100vh-5rem)]">
              {isLoggedIn && (
                <div className="flex items-center gap-4 mb-6 pb-6 border-b border-zinc-200/60">
                  <div className="relative">
                    {user.profilePicture ? (
                      <div className="relative size-14 rounded-full overflow-hidden border border-zinc-200/60 shrink-0">
                        <Image
                          src={user.profilePicture}
                          alt={user.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="bg-zinc-100/50 p-2 rounded-full text-zinc-600 shrink-0">
                        <HugeiconsIcon icon={UserCircleIcon} size={32} />
                      </div>
                    )}
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-semibold text-zinc-800 text-lg truncate">
                      {user.name}
                    </p>
                    <p className="text-sm text-zinc-500 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
              )}

              {/* Main Site Links */}
              <nav className="flex flex-col gap-4 mb-6 pb-6 border-b border-zinc-200/60">
                <Link
                  href="/"
                  onClick={toggleMenu}
                  className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                >
                  <HugeiconsIcon icon={Home09Icon} size={20} /> Home
                </Link>
                <div className="flex flex-col gap-3">
                  <Link
                    href="/properties"
                    onClick={toggleMenu}
                    className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                  >
                    <HugeiconsIcon icon={House02FreeIcons} size={20} />{" "}
                    Properties
                  </Link>
                </div>
                <div className="flex flex-col gap-3 mt-2">
                  <Link
                    href="/explore"
                    onClick={toggleMenu}
                    className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                  >
                    <HugeiconsIcon icon={GlobalSearchIcon} size={20} /> Explore
                  </Link>
                </div>
              </nav>

              {/* Conditional Mobile Auth Links */}
              {isLoggedIn ? (
                <>
                  <nav className="flex flex-col gap-4 mb-6 pb-6 border-b border-zinc-200/60">
                    {/* Dashboard (Signature Pending) */}
                    <Link
                      href="/user/dashboard"
                      onClick={toggleMenu}
                      className="flex items-center justify-between text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      <span className="flex items-center gap-3">
                        <HugeiconsIcon icon={DashboardSquare01Icon} size={20} />{" "}
                        My Dashboard
                      </span>
                      {user.indicators.signaturePending && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 bg-zinc-50 px-2 py-0.5 rounded-full">
                          Sign Lease
                        </span>
                      )}
                    </Link>

                    {/* Saved Properties */}
                    <Link
                      href="/user/saved"
                      onClick={toggleMenu}
                      className="flex items-center justify-between text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      <span className="flex items-center gap-3">
                        <HugeiconsIcon icon={FavouriteIcon} size={20} /> My
                        Saved Homes
                      </span>
                      {user.indicators.newSaved && (
                        <span className="size-2 bg-blue-500 rounded-full" />
                      )}
                    </Link>



                    <Link
                      href="/user/transactions"
                      onClick={toggleMenu}
                      className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon icon={CreditCardPosIcon} size={20} />{" "}
                      Payment History
                    </Link>
                  </nav>

                  <nav className="flex flex-col gap-4">
                    <Link
                      href="/user/settings"
                      onClick={toggleMenu}
                      className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon icon={Settings01Icon} size={20} /> Account
                      Settings
                    </Link>
                    <Link
                      href="/user/maintenance"
                      onClick={toggleMenu}
                      className="flex items-center gap-3 text-lg font-medium text-zinc-700 hover:text-zinc-900 transition"
                    >
                      <HugeiconsIcon icon={CustomerSupportIcon} size={20} />{" "}
                      Help & Support
                    </Link>
                    <form
                      action={logoutAction}
                      className="w-full mt-2"
                      onSubmit={toggleMenu}
                    >
                      <LogoutButton />
                    </form>
                  </nav>
                </>
              ) : (
                <div className="pt-2">
                  <LoginModal>
                    <Button className="w-full h-12 text-lg font-medium bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg">
                      Sign In
                    </Button>
                  </LoginModal>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
