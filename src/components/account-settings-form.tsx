"use client";

import Image from "next/image";
import React, { useActionState, useCallback, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { useDropzone } from "react-dropzone";
import { toast } from "sonner";

import { changePasswordAction } from "@/actions/user/auth.action";
import { updateProfileAction } from "@/actions/user/profile.action";
import { PhoneInput } from "@/components/phone-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Camera01Icon,
  Cancel01Icon,
  CheckmarkBadge01Icon,
  CheckmarkBadge02Icon,
  Loading03Icon,
  LockPasswordIcon,
  UserCircleIcon,
  ViewIcon,
  ViewOffIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

interface InitialUser {
  name: string;
  email: string;
  phone: string;
  profilePicture: string | null;
  countryCode: string;
}

type SettingsTab = "profile" | "password" | "verification";

function PasswordSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      className="h-9 px-4 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md w-full sm:w-auto"
      type="submit"
      disabled={pending}
    >
      {pending && (
        <HugeiconsIcon
          icon={Loading03Icon}
          className="animate-spin mr-1.5"
          size={14}
        />
      )}
      <span>{pending ? "Updating..." : "Update Password"}</span>
    </Button>
  );
}

const initialPasswordState = {
  success: false,
  message: "",
  error: "",
};

const formatPhoneNumber = (input: string): string => {
  const digits = (input || "").replace(/\D/g, "");
  const limited = digits.slice(0, 15);
  if (limited.length <= 3) return limited;
  if (limited.length <= 6) return `${limited.slice(0, 3)} ${limited.slice(3)}`;
  if (limited.length <= 10)
    return `${limited.slice(0, 3)} ${limited.slice(3, 6)} ${limited.slice(6)}`;
  return `${limited.slice(0, 3)} ${limited.slice(3, 6)} ${limited.slice(6, 10)} ${limited.slice(10)}`;
};

export default function AccountSettingsForm({
  initialUser,
  variant = "user",
}: {
  initialUser: InitialUser;
  variant?: "admin" | "user";
}) {
  const isAdmin = variant === "admin";
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // Profile State
  const [phone, setPhone] = useState(formatPhoneNumber(initialUser.phone));
  const [countryCode, setCountryCode] = useState(initialUser.countryCode);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    initialUser.profilePicture,
  );
  const [isProfileSubmitting, setIsProfileSubmitting] = useState(false);

  // React 19 useActionState
  const [passwordState, passwordAction] = useActionState(
    changePasswordAction as any,
    initialPasswordState as any,
  );

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Password strength checks
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasMinLength = newPassword.length >= 8;
  const strengthCount = [hasUppercase, hasNumber, hasMinLength].filter(
    Boolean,
  ).length;

  let strengthLabel = "Password strength";
  if (newPassword.length > 0) {
    if (strengthCount === 1) strengthLabel = "Weak password";
    if (strengthCount === 2) strengthLabel = "Fair password";
    if (strengthCount === 3) strengthLabel = "Strong password";
  }

  const shouldShowConfirmField =
    currentPassword.length > 0 && newPassword.length > 0;

  const isProfileDirty =
    phone.replace(/\D/g, "") !==
      (initialUser.phone || "").replace(/\D/g, "") ||
    countryCode !== initialUser.countryCode ||
    avatarPreview !== initialUser.profilePicture ||
    avatarFile !== null;

  const handleDiscard = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  useEffect(() => {
    if (passwordState?.error) {
      toast.error(passwordState.error);
    } else if (passwordState?.success) {
      toast.success(passwordState.message);
      handleDiscard();
    }
  }, [passwordState]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: { "image/*": [] },
    maxFiles: 1,
    maxSize: 5242880,
  });

  const removeAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isProfileDirty) return;

    setIsProfileSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("name", initialUser.name);
      formData.append("email", initialUser.email);
      formData.append("phoneNumber", phone.replace(/\D/g, ""));
      formData.append("countryCode", countryCode);
      if (avatarFile) formData.append("profilePicture", avatarFile);

      const result = await updateProfileAction(formData);
      if (result.success) {
        toast.success(result.message || "Profile updated successfully!");
      } else {
        toast.error(result.error || "Failed to update profile.");
      }
    } catch {
      toast.error("Failed to update profile. Please try again.");
    } finally {
      setIsProfileSubmitting(false);
    }
  };

  const navItems: {
    id: SettingsTab;
    label: string;
    description: string;
    icon: typeof UserCircleIcon;
  }[] = [
    {
      id: "profile",
      label: "Profile Details",
      description: "Avatar and contact phone",
      icon: UserCircleIcon,
    },
    {
      id: "password",
      label: "Security & Password",
      description: "Update login credentials",
      icon: LockPasswordIcon,
    },
    ...(!isAdmin
      ? [
          {
            id: "verification" as const,
            label: "Identity Verification",
            description: "Ghana Card verification",
            icon: CheckmarkBadge01Icon,
          },
        ]
      : []),
  ];

  return (
    <div
      className={
        isAdmin
          ? "min-h-screen bg-[#FAFAFA] px-4 md:px-6 lg:px-8 pb-10 font-sans"
          : "max-w-6xl mx-auto p-3 md:p-8 w-full overflow-x-hidden box-border font-sans"
      }
    >
      <div className={isAdmin ? "max-w-[1440px] mx-auto pt-6 space-y-5" : ""}>
        {/* HEADER */}
        <div
          className={
            isAdmin
              ? "flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              : "mb-5 md:mb-7"
          }
        >
          <div>
            <div className="flex items-center gap-2">
              <h1
                className={
                  isAdmin
                    ? "text-xl font-semibold text-zinc-900 tracking-tight"
                    : "text-xl md:text-2xl font-bold text-zinc-900 tracking-tight"
                }
              >
                Account Settings
              </h1>
              {isAdmin && (
                <Badge
                  variant="outline"
                  className="text-[10px] font-medium px-2 py-0.5 rounded-sm bg-zinc-100 text-zinc-700 border-zinc-200/80"
                >
                  Admin Account
                </Badge>
              )}
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Manage your profile information, contact phone number, and password security.
            </p>
          </div>
        </div>

        {/* LAYOUT */}
        <div className="flex flex-col lg:flex-row gap-5 items-start w-full">
          {/* SIDEBAR NAVIGATION */}
          <aside className="w-full lg:w-64 shrink-0 bg-white border border-zinc-200/80 rounded-lg overflow-hidden">
            <nav className="flex flex-row lg:flex-col overflow-x-auto lg:overflow-visible">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-3 px-4 py-3 text-left transition-colors border-b-2 lg:border-b-0 lg:border-l-2 shrink-0 lg:w-full ${
                      isActive
                        ? "border-zinc-900 bg-zinc-50/80 text-zinc-900"
                        : "border-transparent text-zinc-600 hover:bg-zinc-50/50 hover:text-zinc-900"
                    }`}
                  >
                    <HugeiconsIcon
                      icon={item.icon}
                      size={16}
                      className={isActive ? "text-zinc-900" : "text-zinc-400"}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-zinc-400 hidden lg:block truncate">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* MAIN CONTENT CARD */}
          <main className="flex-1 w-full min-w-0 bg-white border border-zinc-200/80 rounded-lg p-5 md:p-7">
            {activeTab === "profile" && (
              <form onSubmit={handleProfileSubmit} className="space-y-6">
                <div className="pb-4 border-b border-zinc-200/80">
                  <h2 className="text-sm font-semibold text-zinc-900">
                    Profile Information
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Update your profile photo and mobile contact number.
                  </p>
                </div>

                {/* Avatar Upload */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div
                    {...getRootProps()}
                    className={`relative h-20 w-20 rounded-full flex items-center justify-center border border-dashed overflow-hidden cursor-pointer group transition-colors shrink-0 ${
                      isDragActive
                        ? "border-zinc-900 bg-zinc-50"
                        : "border-zinc-300 hover:bg-zinc-50"
                    }`}
                  >
                    <input {...getInputProps()} className="hidden" />
                    {avatarPreview ? (
                      <Image
                        src={avatarPreview}
                        alt="Profile Avatar"
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <HugeiconsIcon
                        icon={UserCircleIcon}
                        size={32}
                        className="text-zinc-400"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <HugeiconsIcon
                        icon={Camera01Icon}
                        size={18}
                        className="text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        onClick={open}
                        className="h-8 px-3 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md"
                      >
                        Upload New
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={removeAvatar}
                        disabled={!avatarPreview}
                        className="h-8 px-3 text-xs font-medium text-zinc-600 border-zinc-200/80 rounded-md"
                      >
                        Remove
                      </Button>
                    </div>
                    <p className="text-[11px] text-zinc-500">
                      Recommended: Square JPG, PNG, or WebP. Max 5MB.
                    </p>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel
                      htmlFor="name"
                      className="text-xs font-medium text-zinc-700"
                    >
                      Full Name
                    </FieldLabel>
                    <Input
                      id="name"
                      value={initialUser.name}
                      readOnly
                      disabled
                      placeholder="Enter your full name"
                      className="h-9 text-xs bg-zinc-50 text-zinc-500 cursor-not-allowed border-zinc-200/80 shadow-none"
                      required
                    />
                  </Field>

                  <Field>
                    <FieldLabel
                      htmlFor="email"
                      className="text-xs font-medium text-zinc-700"
                    >
                      Email Address
                    </FieldLabel>
                    <Input
                      id="email"
                      type="email"
                      value={initialUser.email}
                      readOnly
                      disabled
                      className="h-9 text-xs bg-zinc-50 text-zinc-500 cursor-not-allowed border-zinc-200/80 shadow-none"
                      required
                    />
                  </Field>

                  <Field className="md:col-span-2 lg:col-span-1">
                    <FieldLabel
                      htmlFor="phone"
                      className="text-xs font-medium text-zinc-700"
                    >
                      Mobile Number
                    </FieldLabel>
                    <PhoneInput
                      id="phone"
                      name="phoneNumber"
                      value={phone}
                      onChange={setPhone}
                      countryCode={countryCode}
                      onCountryCodeChange={setCountryCode}
                      required
                    />
                    <input type="hidden" name="countryCode" value={countryCode} />
                  </Field>
                </div>

                <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200/60">
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    <strong className="font-semibold text-zinc-700">Note:</strong>{" "}
                    Your name and email are locked to match your verified identity and system records. Contact support to request a legal name or email change.
                  </p>
                </div>

                <div className="pt-4 border-t border-zinc-200/80 flex justify-end">
                  <Button
                    type="submit"
                    disabled={!isProfileDirty || isProfileSubmitting}
                    className="h-9 px-4 text-xs font-medium bg-zinc-900 hover:bg-zinc-800 text-white rounded-md disabled:opacity-50"
                  >
                    {isProfileSubmitting && (
                      <HugeiconsIcon
                        icon={Loading03Icon}
                        className="animate-spin mr-1.5"
                        size={14}
                      />
                    )}
                    {isProfileSubmitting ? "Saving Changes..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            )}

            {activeTab === "password" && (
              <form action={passwordAction} className="max-w-lg space-y-5">
                <div className="pb-4 border-b border-zinc-200/80 flex items-start gap-3">
                  <div className="p-2 border border-zinc-200/80 rounded-md text-zinc-700 bg-zinc-50 shrink-0">
                    <HugeiconsIcon icon={LockPasswordIcon} size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Change Password
                    </h2>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Update your password to keep your account secure.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <Field>
                    <FieldLabel
                      htmlFor="currentPassword"
                      className="text-xs font-medium text-zinc-700"
                    >
                      Current Password
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        name="currentPassword"
                        type={showCurrent ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                        placeholder="••••••••"
                        className="h-9 text-xs bg-white border-zinc-200/80 pr-9 shadow-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent(!showCurrent)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                      >
                        <HugeiconsIcon
                          icon={!showCurrent ? ViewOffIcon : ViewIcon}
                          size={15}
                        />
                      </button>
                    </div>
                  </Field>

                  <Field>
                    <FieldLabel
                      htmlFor="newPassword"
                      className="text-xs font-medium text-zinc-700"
                    >
                      New Password
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        id="newPassword"
                        name="newPassword"
                        type={showNew ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        required
                        placeholder="••••••••"
                        className="h-9 text-xs bg-white border-zinc-200/80 pr-9 shadow-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(!showNew)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                      >
                        <HugeiconsIcon
                          icon={!showNew ? ViewOffIcon : ViewIcon}
                          size={15}
                        />
                      </button>
                    </div>
                  </Field>

                  {shouldShowConfirmField && (
                    <Field className="animate-in fade-in duration-200">
                      <FieldLabel
                        htmlFor="confirmPassword"
                        className="text-xs font-medium text-zinc-700"
                      >
                        Confirm New Password
                      </FieldLabel>
                      <div className="relative">
                        <Input
                          id="confirmPassword"
                          name="confirmPassword"
                          type={showConfirm ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          placeholder="••••••••"
                          className="h-9 text-xs bg-white border-zinc-200/80 pr-9 shadow-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm(!showConfirm)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                        >
                          <HugeiconsIcon
                            icon={showConfirm ? ViewOffIcon : ViewIcon}
                            size={15}
                          />
                        </button>
                      </div>
                    </Field>
                  )}

                  {/* Password Strength */}
                  <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200/60 space-y-2.5">
                    <div className="flex gap-1.5 h-1.5 w-full">
                      <div
                        className={`flex-1 rounded-full transition-colors ${
                          newPassword.length === 0
                            ? "bg-zinc-200"
                            : strengthCount === 1
                              ? "bg-red-500"
                              : strengthCount === 2
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                        }`}
                      />
                      <div
                        className={`flex-1 rounded-full transition-colors ${
                          newPassword.length === 0
                            ? "bg-zinc-200"
                            : strengthCount >= 2
                              ? strengthCount === 2
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                              : "bg-zinc-200"
                        }`}
                      />
                      <div
                        className={`flex-1 rounded-full transition-colors ${
                          newPassword.length === 0
                            ? "bg-zinc-200"
                            : strengthCount === 3
                              ? "bg-emerald-500"
                              : "bg-zinc-200"
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-zinc-500 font-medium">
                      <span
                        className={
                          strengthCount === 3
                            ? "text-emerald-600"
                            : "text-zinc-700"
                        }
                      >
                        {strengthLabel}.
                      </span>{" "}
                      Must contain:
                    </p>
                    <ul className="text-[11px] space-y-1">
                      <li
                        className={`flex items-center gap-1.5 ${
                          hasUppercase ? "text-zinc-900" : "text-zinc-500"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={hasUppercase ? CheckmarkBadge02Icon : Cancel01Icon}
                          size={14}
                          className={
                            hasUppercase ? "text-emerald-500" : "text-zinc-400"
                          }
                        />
                        At least 1 uppercase letter
                      </li>
                      <li
                        className={`flex items-center gap-1.5 ${
                          hasNumber ? "text-zinc-900" : "text-zinc-500"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={hasNumber ? CheckmarkBadge02Icon : Cancel01Icon}
                          size={14}
                          className={
                            hasNumber ? "text-emerald-500" : "text-zinc-400"
                          }
                        />
                        At least 1 number
                      </li>
                      <li
                        className={`flex items-center gap-1.5 ${
                          hasMinLength ? "text-zinc-900" : "text-zinc-500"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={hasMinLength ? CheckmarkBadge02Icon : Cancel01Icon}
                          size={14}
                          className={
                            hasMinLength ? "text-emerald-500" : "text-zinc-400"
                          }
                        />
                        At least 8 characters
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="pt-4 border-t border-zinc-200/80 flex flex-col sm:flex-row items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDiscard}
                    className="h-9 px-4 text-xs font-medium text-zinc-700 border-zinc-200/80 w-full sm:w-auto"
                  >
                    Discard
                  </Button>
                  <PasswordSubmitButton />
                </div>
              </form>
            )}

            {activeTab === "verification" && !isAdmin && (
              <div className="h-48 flex items-center justify-center text-zinc-500 text-xs text-center px-4">
                Identity Verification (Ghana Card) Flow goes here.
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
