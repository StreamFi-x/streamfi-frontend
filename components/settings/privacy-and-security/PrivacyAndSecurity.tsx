"use client";

import type React from "react";
import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Check, ChevronDown, X, AlertTriangle, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useStellarWallet } from "@/contexts/stellar-wallet-context";
import TwoFactorManager from "./two-factor-manager";
import ChangePasswordModal from "./change-password-modal";
import StepUpDialog, { type ProtectedAction } from "./step-up-dialog";

interface ToggleSwitchProps {
  enabled: boolean;
  onChange: () => void;
}

interface SectionCardProps {
  children: React.ReactNode;
  className?: string;
}

interface ToggleSectionProps {
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  actionButton?: {
    text: string;
    onClick: () => void;
  };
}

interface DropdownProps {
  selected: string;
  options: string[];
  onSelect: (option: string) => void;
  label: string;
  description: string;
}

interface CheckboxProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  description: string;
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
}

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: "success" | "error" | "warning";
  title: string;
  message: string;
}

// Reusable Modal Component
const Modal: React.FC<ModalProps> = ({ isOpen, onClose, children, title }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-black/50 dark:bg-black/80 fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={onClose}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-modal border border-border shadow-xl rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6">
                {title && (
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-foreground text-lg font-semibold">
                      {title}
                    </h3>
                    <button
                      onClick={onClose}
                      className="text-muted-foreground hover:text-white transition-colors"
                    >
                      <X size={20} />
                    </button>
                  </div>
                )}
                {children}
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

// Feedback Modal Component
const FeedbackModal: React.FC<FeedbackModalProps> = ({
  isOpen,
  onClose,
  type,
  title,
  message,
}) => {
  const icons = {
    success: <Check className="w-12 h-12 text-green-500 mx-auto" />,
    error: <X className="w-12 h-12 text-red-500 mx-auto" />,
    warning: <AlertTriangle className="w-12 h-12 text-yellow-500 mx-auto" />,
  };

  const colors = {
    success: "text-success",
    error: "text-error",
    warning: "text-yellow-600 dark:text-yellow-400",
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <div className="text-center">
        {icons[type]}
        <h3 className={`text-lg font-semibold mt-4 ${colors[type]}`}>
          {title}
        </h3>
        <p className="text-muted-foreground mt-2">{message}</p>
        <button
          onClick={onClose}
          className="bg-highlight hover:bg-highlight/80 text-white w-full mt-6 px-4 py-2 rounded-lg"
        >
          Close
        </button>
      </div>
    </Modal>
  );
};

// Update the VerifyEmailModal component to use the actual API
const VerifyEmailModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  email: string;
  onSuccess: () => void;
}> = ({ isOpen, onClose, email, onSuccess }) => {
  const [code, setCode] = useState(["", "", "", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning";
    title: string;
    message: string;
  } | null>(null);

  const handleCodeChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);
    if (digit && index < 5) {
      document.getElementById(`code-${index + 1}`)?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !code[index] && index > 0) {
      document.getElementById(`code-${index - 1}`)?.focus();
    }
  };

  // Paste — distribute digits across all boxes starting from the pasted box
  const handlePaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    startIndex: number
  ) => {
    e.preventDefault();
    const digits = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6 - startIndex);
    if (!digits) {
      return;
    }
    const newCode = [...code];
    digits.split("").forEach((char, i) => {
      newCode[startIndex + i] = char;
    });
    setCode(newCode);
    document
      .getElementById(`code-${Math.min(startIndex + digits.length, 5)}`)
      ?.focus();
  };

  const handleSubmit = async () => {
    const verificationCode = code.join("");

    if (verificationCode.length !== 6) {
      setFeedback({
        type: "error",
        title: "Invalid Code",
        message: "Please enter the complete 6-digit verification code.",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Call the actual API endpoint to verify the email using the correct format from YAML
      const response = await fetch("/api/users/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email,
          token: verificationCode, // Changed from 'code' to 'token' as per YAML spec
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setFeedback({
          type: "success",
          title: "Email Verified!",
          message: "Your email address has been successfully verified.",
        });

        // Close modal after showing success
        setTimeout(() => {
          onClose();
          onSuccess();
          setCode(["", "", "", "", "", ""]);
          setFeedback(null);
        }, 2000);
      } else {
        // Handle different error status codes as per YAML
        let errorMessage =
          "The verification code is incorrect. Please try again.";

        if (response.status === 410) {
          errorMessage =
            "The verification code has expired. Please request a new one.";
        } else if (response.status === 404) {
          errorMessage = "User not found. Please check your email address.";
        } else if (data.message) {
          errorMessage = data.message;
        }

        setFeedback({
          type: "error",
          title: "Verification Failed",
          message: errorMessage,
        });
        setCode(["", "", "", "", "", ""]);
      }
    } catch {
      // Error handling for email verification
      setFeedback({
        type: "error",
        title: "Error",
        message: "An unexpected error occurred. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    try {
      // Call the API to request a new verification code
      const response = await fetch("/api/request-email-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      if (response.ok) {
        setFeedback({
          type: "success",
          title: "Code Sent",
          message: "A new verification code has been sent to your email.",
        });
      } else {
        const data = await response.json();
        setFeedback({
          type: "error",
          title: "Failed to Send Code",
          message:
            data.message ||
            "Failed to send verification code. Please try again.",
        });
      }
    } catch {
      // Error handling for requesting verification code
      setFeedback({
        type: "error",
        title: "Error",
        message: "An unexpected error occurred. Please try again.",
      });
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose}>
        <div className="text-center">
          <h3 className="text-foreground text-left text-2xl font-semibold mb-5">
            Verify Your Email
          </h3>

          <p className="text-muted-foreground mb-7 text-sm">
            Enter the 6-digit code sent to{" "}
            <strong className="text-foreground">
              {email || "cassandra@gmail.com."}
            </strong>
            .<br />
            This code is valid for 5 minutes.
          </p>

          <div className="flex justify-center space-x-3 mb-8">
            {code.map((digit, index) => (
              <input
                key={index}
                id={`code-${index}`}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={digit}
                placeholder={focusedIndex === index ? "-" : ""}
                onChange={e => handleCodeChange(index, e.target.value)}
                onKeyDown={e => handleKeyDown(index, e)}
                onPaste={e => handlePaste(e, index)}
                onFocus={e => {
                  setFocusedIndex(index);
                  e.target.select();
                }}
                onBlur={() => setFocusedIndex(null)}
                className="bg-input border border-border w-12 h-12 text-center text-lg font-semibold rounded-lg focus:border-highlight focus:ring-1 focus:ring-highlight focus:ring-opacity-20 outline-none transition-colors text-foreground caret-foreground"
                disabled={isLoading}
              />
            ))}
          </div>

          <button
            onClick={handleSubmit}
            disabled={isLoading || code.some(digit => !digit)}
            className="bg-highlight hover:bg-highlight/80 text-white w-full py-3 rounded-lg font-medium disabled:bg-gray-600 disabled:cursor-not-allowed flex items-center justify-center mb-4"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Verifying...
              </>
            ) : (
              "Verify"
            )}
          </button>

          <div className="text-muted-foreground mt-5 text-sm">
            Didn&apos;t receive a code?{" "}
            <button
              onClick={handleResendCode}
              className="text-foreground hover:text-foreground/70 font-medium underline"
              disabled={isLoading}
            >
              Resend
            </button>
          </div>
        </div>
      </Modal>

      <FeedbackModal
        isOpen={!!feedback}
        onClose={() => setFeedback(null)}
        type={feedback?.type || "success"}
        title={feedback?.title || ""}
        message={feedback?.message || ""}
      />
    </>
  );
};

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ enabled, onChange }) => {
  return (
    <div
      className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer ${enabled ? "bg-highlight" : "bg-muted"}`}
      onClick={onChange}
    >
      <div
        className={`bg-white w-4 h-4 rounded-full transform transition-transform ${enabled ? "translate-x-6" : "translate-x-0"}`}
      />
    </div>
  );
};

const SectionCard: React.FC<SectionCardProps> = ({
  children,
  className = "",
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={`bg-card border border-border shadow-sm rounded-lg mb-6 p-6 ${className}`}
    >
      {children}
    </motion.div>
  );
};

const ToggleSection: React.FC<ToggleSectionProps> = ({
  title,
  description,
  enabled,
  onToggle,
  actionButton,
}) => {
  return (
    <SectionCard>
      <div className="flex justify-between items-center">
        <h2 className="text-highlight text-xl font-medium">{title}</h2>
        <ToggleSwitch enabled={enabled} onChange={onToggle} />
      </div>
      <p className="text-muted-foreground italic text-sm mt-2">{description}</p>
      {actionButton && (
        <div className="flex justify-end mt-4">
          <button
            className="bg-highlight hover:bg-highlight/80 text-white px-4 py-2 rounded-md"
            onClick={actionButton.onClick}
          >
            {actionButton.text}
          </button>
        </div>
      )}
    </SectionCard>
  );
};

const Dropdown: React.FC<DropdownProps> = ({
  selected,
  options,
  onSelect,
  label,
  description,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (option: string) => {
    onSelect(option);
    setIsOpen(false);
  };

  return (
    <div className="mb-6">
      <h3 className="text-foreground text-base mb-3">{label}</h3>

      <div className="relative">
        <button
          className="bg-input text-foreground w-full px-4 py-3 rounded-lg flex justify-between items-center"
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>{selected}</span>
          <ChevronDown size={20} />
        </button>

        {isOpen && (
          <div className="bg-card border border-border shadow-sm rounded-lg absolute w-full mt-1 z-10">
            {options.map(option => (
              <button
                key={option}
                className="text-foreground hover:bg-surface-hover w-full px-4 py-3 text-left"
                onClick={() => handleSelect(option)}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="text-muted-foreground text-sm mt-2 italic">{description}</p>
    </div>
  );
};

const Checkbox: React.FC<CheckboxProps> = ({
  checked,
  onChange,
  label,
  description,
}) => {
  return (
    <div>
      <h3 className="text-foreground text-base mb-3">{label}</h3>

      <div className="flex items-start gap-3 mb-2">
        <div
          className={`flex items-center justify-center w-5 h-5 rounded border ${checked ? "bg-highlight border-highlight" : "bg-transparent border-border"} cursor-pointer mt-1`}
          onClick={onChange}
        >
          {checked && <Check size={16} className="text-white" />}
        </div>
        <span className="text-foreground">{label}</span>
      </div>

      <p className="text-muted-foreground text-sm italic">{description}</p>
    </div>
  );
};

const PrivacySecurityPage: React.FC = () => {
  // Reactive Privy session — updates via both sessionStorage restore and
  // the "privy-wallet-set" event, so it works even if createSession() is
  // still in-flight when this page mounts.
  const { privyWallet } = useStellarWallet();
  const isPrivyUser = !!privyWallet;

  // State management for all settings
  const [settings, setSettings] = useState({
    showActivityStatus: true,
    profileVisibility: "Public (Everyone)",
    emailVerified: false,
  });

  // Modal states
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "warning";
    title: string;
    message: string;
  } | null>(null);

  const [userEmail, setUserEmail] = useState("");

  // Custodial wallet export state (only shown for Privy/Google users)
  const [exportedKey, setExportedKey] = useState<string | null>(null);
  const [keyRevealed, setKeyRevealed] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [keyCopied, setKeyCopied] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [decryptionFailed, setDecryptionFailed] = useState(false);
  const [stepUpAction, setStepUpAction] = useState<ProtectedAction | null>(
    null
  );

  // Handle all setting changes
  const updateSetting = useCallback(
    (key: keyof typeof settings, value: boolean | string) => {
      setSettings(prev => ({
        ...prev,
        [key]: value,
      }));
    },
    []
  );

  // Load email and email-verified status from sessionStorage (wallet users).
  // For Privy users we fall back to privyWallet.email in the render below.
  useEffect(() => {
    try {
      const userData = sessionStorage.getItem("userData");
      if (userData) {
        const parsedUserData = JSON.parse(userData);
        if (parsedUserData.email) {
          setUserEmail(parsedUserData.email);
        }
        if (parsedUserData.emailverified) {
          updateSetting("emailVerified", true);
        }
      }
    } catch {
      // ignore parse errors
    }
  }, [updateSetting]);

  const handleExportKey = async (challengeId?: string) => {
    if (!challengeId) {
      setStepUpAction("wallet_export");
      return;
    }
    setIsExporting(true);
    setExportError(null);
    setDecryptionFailed(false);
    try {
      const res = await fetch("/api/auth/export-key", {
        method: "POST",
        credentials: "include",
        headers: { "x-step-up-challenge": challengeId },
      });
      const data = await res.json();
      if (!res.ok) {
        // Detect key-mismatch (encryption key rotated after wallet was created)
        if (
          data.error?.includes("decrypt") ||
          data.error?.includes("contact support")
        ) {
          setDecryptionFailed(true);
          setExportError(
            "Your saved wallet could not be decrypted. Contact support before replacing it; regeneration creates a different wallet address."
          );
        } else {
          setExportError(data.error ?? "Failed to export key");
        }
        return;
      }
      setExportedKey(data.secretKey);
      setKeyRevealed(false); // start blurred
    } catch {
      setExportError("Network error — please try again");
    } finally {
      setIsExporting(false);
    }
  };

  const handleRegenerateWallet = async (challengeId?: string) => {
    if (!challengeId) {
      setStepUpAction("wallet_regeneration");
      return;
    }
    setIsRegenerating(true);
    setExportError(null);
    setDecryptionFailed(false);
    try {
      const res = await fetch("/api/auth/regenerate-wallet", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepUpChallengeId: challengeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExportError(data.error ?? "Failed to regenerate wallet");
        return;
      }
      // Key re-generated — now export it immediately
      await handleExportKey();
    } catch {
      setExportError("Network error — please try again");
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleCopyKey = () => {
    if (!exportedKey) {
      return;
    }
    navigator.clipboard.writeText(exportedKey).then(() => {
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 2000);
    });
  };

  const showFeedback = (
    type: "success" | "error" | "warning",
    title: string,
    message: string
  ) => {
    setFeedback({ type, title, message });
  };

  const toggleActivityStatus = () => {
    updateSetting("showActivityStatus", !settings.showActivityStatus);
  };

  const selectVisibilityOption = (option: string) => {
    updateSetting("profileVisibility", option);
  };

  const handleChangePassword = () => {
    setShowPasswordModal(true);
  };

  // Update the handleVerifyEmail function to always show the modal
  const handleVerifyEmail = async () => {
    // Always show the modal first, regardless of API status
    setShowVerifyModal(true);

    // Try to send verification email in the background
    try {
      const response = await fetch("/api/request-email-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: userEmail }),
      });

      if (!response.ok) {
        // Failed to send verification email, but modal is still shown
      }
    } catch {
      // Error requesting email verification, but modal is still shown
    }
  };

  const handleEmailVerified = () => {
    updateSetting("emailVerified", true);

    // Update the user data in sessionStorage
    try {
      const userData = sessionStorage.getItem("userData");
      if (userData) {
        const parsedUserData = JSON.parse(userData);
        parsedUserData.emailverified = true;
        sessionStorage.setItem("userData", JSON.stringify(parsedUserData));
      }
    } catch {
      // Error updating user data in sessionStorage
    }

    showFeedback(
      "success",
      "Email Verified",
      "Your email has been successfully verified!"
    );
  };

  const handleSaveChanges = () => {
    // TODO: Replace with actual API call
    // Example: await updateUserSettings(settings);

    showFeedback(
      "success",
      "Settings Saved",
      "Your privacy and security settings have been updated successfully!"
    );
  };

  const visibilityOptions = [
    "Public (Everyone)",
    "Friends Only",
    "Private (Only Me)",
  ];

  return (
    <div className="bg-secondary text-foreground min-h-screen">
      <div className="max-w-8xl mx-auto">
        {/* Email Verification Section */}
        <SectionCard>
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <h2 className="text-highlight text-xl font-medium mb-2">
                Verify Email Address
              </h2>
              <p className="text-muted-foreground italic text-sm mb-4">
                Confirm your email address to keep account notices and recovery
                options current.
              </p>
              <div className="bg-input flex w-full justify-between px-3 py-4 items-center gap-2 rounded">
                <span className="text-muted-foreground">
                  {userEmail || privyWallet?.email || "No email found"}
                </span>
                {settings.emailVerified ? (
                  <Check className="w-4 h-4 text-green-500" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-yellow-500" />
                )}
              </div>
            </div>
          </div>
          <div className="ml-4 justify-end flex gap-4 mt-4">
            {settings.emailVerified ? (
              <button
                disabled
                className="bg-gray-600 text-gray-300 px-4 py-2 rounded-md cursor-not-allowed"
              >
                Email Verified
              </button>
            ) : (
              <button
                onClick={handleVerifyEmail}
                className="bg-highlight hover:bg-highlight/80 text-white px-4 py-2 rounded-md"
              >
                Verify Email
              </button>
            )}
          </div>
        </SectionCard>

        <TwoFactorManager />

        {/* Password */}
        <SectionCard>
          <h2 className="text-highlight text-xl font-medium mb-2">Password</h2>
          <p className="text-muted-foreground">
            <button
              className="text-highlight hover:underline italic"
              onClick={handleChangePassword}
            >
              Change password
            </button>{" "}
            to improve your account security.
          </p>
        </SectionCard>

        <SectionCard>
          <h2 className="text-highlight text-xl font-medium mb-4">
            Privacy Controls
          </h2>

          <Dropdown
            label="Profile Visibility"
            description="Choose who can see your profile."
            selected={settings.profileVisibility}
            options={visibilityOptions}
            onSelect={selectVisibilityOption}
          />

          <hr className="border border-border my-4" />

          <Checkbox
            label="Show Activity Status"
            description="Others can see when you're active on StreamFi."
            checked={settings.showActivityStatus}
            onChange={toggleActivityStatus}
          />
        </SectionCard>

        {/* Custodial Wallet Export — only visible to Google/Privy users */}
        {isPrivyUser && (
          <SectionCard>
            <h2 className="text-highlight text-xl font-medium mb-2">
              Stellar Wallet
            </h2>
            <p className="text-muted-foreground text-sm mb-4">
              Your account uses a StreamFi-managed Stellar wallet. You can
              export your private key to self-custody your funds using any
              Stellar wallet (e.g. Freighter, Lobstr).
            </p>

            <div className="rounded-md border border-yellow-600/40 bg-yellow-900/20 px-4 py-3 text-xs text-yellow-300 mb-4 flex gap-2 items-start">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                <strong>Keep your private key secret.</strong> Anyone with it
                has full control of your wallet. Store it securely offline —
                StreamFi cannot recover it if lost.
              </span>
            </div>

            {!exportedKey ? (
              <button
                onClick={() => void handleExportKey()}
                disabled={isExporting}
                className="bg-highlight hover:bg-highlight/80 disabled:opacity-50 text-white px-5 py-2 rounded-md text-sm font-medium flex items-center gap-2"
              >
                {isExporting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : null}
                {isExporting ? "Fetching key..." : "Export Private Key"}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <code
                    className={`block w-full break-all bg-input border border-border rounded-md px-4 py-3 text-xs font-mono text-green-600 dark:text-green-400 transition-all ${keyRevealed ? "" : "blur-sm select-none"}`}
                  >
                    {exportedKey}
                  </code>
                  {!keyRevealed && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <button
                        onClick={() => setKeyRevealed(true)}
                        className="bg-background/80 border border-border px-4 py-2 rounded-md text-sm text-foreground hover:bg-surface-hover"
                      >
                        Click to reveal
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex gap-3">
                  {keyRevealed && (
                    <button
                      onClick={handleCopyKey}
                      className="text-sm border border-border px-4 py-2 rounded-md hover:bg-surface-hover text-foreground"
                    >
                      {keyCopied ? "Copied!" : "Copy"}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setExportedKey(null);
                      setKeyRevealed(false);
                    }}
                    className="text-sm text-muted-foreground hover:text-foreground"
                  >
                    Hide
                  </button>
                </div>
              </div>
            )}

            {exportError && (
              <div className="mt-3 space-y-2">
                <p className="text-red-400 text-xs">{exportError}</p>
                {decryptionFailed && (
                  <div className="rounded-md border border-orange-600/40 bg-orange-900/20 px-4 py-3 text-xs text-orange-300 space-y-2">
                    <p>
                      <strong>
                        ⚠️ This will generate a NEW Stellar wallet address.
                      </strong>{" "}
                      Only proceed if you have no funds on your current
                      custodial address.
                    </p>
                    <button
                      onClick={() => void handleRegenerateWallet()}
                      disabled={isRegenerating}
                      className="bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white px-4 py-1.5 rounded-md text-xs font-medium flex items-center gap-2"
                    >
                      {isRegenerating ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : null}
                      {isRegenerating ? "Regenerating..." : "Regenerate Wallet"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </SectionCard>
        )}

        {/* Account Data & Danger Zone Entry Point */}
        <SectionCard className="border-red-500/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-highlight text-xl font-medium mb-1">
                Account Data &amp; Danger Zone
              </h2>
              <p className="text-muted-foreground text-sm">
                Export a copy of your personal data or schedule permanent
                account deletion.
              </p>
            </div>
            <Link
              href="/settings/account"
              className="border border-border hover:bg-surface-hover text-foreground px-4 py-2 rounded-md text-sm font-medium text-center shrink-0"
            >
              Manage Account &amp; Data
            </Link>
          </div>
        </SectionCard>

        {/* Save Changes Button */}
        <div className="flex justify-end mb-8">
          <button
            className="bg-highlight hover:bg-highlight/80 text-white w-full md:w-auto px-6 py-3 rounded-md mb-[4em] lg:mb-0"
            onClick={handleSaveChanges}
          >
            Save Changes
          </button>
        </div>
      </div>

      {/* Modals */}
      <VerifyEmailModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        email={userEmail}
        onSuccess={handleEmailVerified}
      />

      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSuccess={() =>
          showFeedback(
            "success",
            "Password Updated",
            "Your account password has been updated successfully!"
          )
        }
      />

      <FeedbackModal
        isOpen={!!feedback}
        onClose={() => setFeedback(null)}
        type={feedback?.type || "success"}
        title={feedback?.title || ""}
        message={feedback?.message || ""}
      />
      <StepUpDialog
        action={stepUpAction}
        resourceId="self"
        onCancel={() => setStepUpAction(null)}
        onApproved={(challengeId, action) => {
          setStepUpAction(null);
          if (action === "wallet_export") {
            void handleExportKey(challengeId);
          } else {
            void handleRegenerateWallet(challengeId);
          }
        }}
      />
    </div>
  );
};

export default PrivacySecurityPage;
