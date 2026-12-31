import { useSSO } from "@clerk/expo";
import { useSignIn, useSignUp } from "@clerk/expo/legacy";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useRef, useState, type ReactNode } from "react";
import { Image as RNImage } from "react-native";
import { Path, Svg } from "react-native-svg";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const SPLASH_ICON = require("../../assets/images/splash-icon.png");

type AuthMode = "sign-in" | "sign-up";
type SocialStrategy = "oauth_google" | "oauth_github";
type Screen = "auth" | "forgot" | "reset";

function getErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "errors" in error) {
    const errors = (error as { errors?: { longMessage?: string; message?: string }[] }).errors;
    return (
      errors?.[0]?.longMessage ??
      errors?.[0]?.message ??
      "Something went wrong. Please try again."
    );
  }
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function BrandMark() {
  return (
    <View className="items-center">
      <View
        style={{
          width: 96,
          height: 96,
          borderRadius: 48,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#ffffff",
        }}
      >
        <RNImage source={SPLASH_ICON} style={{ width: 96, height: 96 }} resizeMode="cover" />
      </View>
      <Text className="mt-3 text-2xl font-black tracking-tight text-[#171717]">Victor-Mart</Text>
    </View>
  );
}

function GoogleIcon() {
  return (
    <Svg
      {...(Platform.OS !== "web"
        ? { accessibilityElementsHidden: true, importantForAccessibility: "no" as const }
        : { "aria-hidden": true })}
      height={18}
      viewBox="0 0 24 24"
      width={18}
    >
      <Path d="M21.35 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h5.2a4.44 4.44 0 0 1-1.93 2.91v2.42h3.13c1.83-1.68 2.95-4.16 2.95-7.36Z" fill="#4285F4" />
      <Path d="M12 21.75c2.61 0 4.8-.86 6.4-2.34l-3.13-2.42c-.87.58-1.98.92-3.27.92-2.51 0-4.64-1.7-5.4-3.98H3.36v2.5A9.66 9.66 0 0 0 12 21.75Z" fill="#34A853" />
      <Path d="M6.6 13.93a5.8 5.8 0 0 1 0-3.86v-2.5H3.36a9.75 9.75 0 0 0 0 8.86l3.24-2.5Z" fill="#FBBC05" />
      <Path d="M12 6.09c1.42 0 2.7.49 3.7 1.45l2.78-2.78C16.8 3.14 14.61 2.25 12 2.25a9.66 9.66 0 0 0-8.64 5.32l3.24 2.5c.76-2.28 2.89-3.98 5.4-3.98Z" fill="#EA4335" />
    </Svg>
  );
}

function GithubIcon() {
  return (
    <Svg
      {...(Platform.OS !== "web"
        ? { accessibilityElementsHidden: true, importantForAccessibility: "no" as const }
        : { "aria-hidden": true })}
      height={18}
      viewBox="0 0 24 24"
      width={18}
    >
      <Path d="M12 .3a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.25c-3.34.73-4.04-1.42-4.04-1.42-.55-1.39-1.33-1.76-1.33-1.76-1.09-.75.08-.74.08-.74 1.2.09 1.84 1.23 1.84 1.23 1.07 1.84 2.8 1.31 3.49 1 .11-.78.42-1.31.76-1.61-2.67-.3-5.47-1.34-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.66.24 2.88.12 3.18a4.7 4.7 0 0 1 1.24 3.22c0 4.6-2.8 5.62-5.48 5.92.43.37.81 1.1.81 2.22v3.29c0 .32.22.69.83.58A12 12 0 0 0 12 .3Z" fill="#171717" />
    </Svg>
  );
}

function SocialButton({
  label,
  icon,
  onPress,
  disabled,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      className="h-12 flex-row items-center justify-center rounded-full border border-[#d4d4d8] bg-white active:bg-[#f6f6f6]"
      disabled={disabled}
      onPress={onPress}
    >
      <View className="absolute left-4">{icon}</View>
      <Text className="text-sm font-semibold text-[#171717]">{label}</Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  secureTextEntry,
  keyboardType,
  textContentType,
  onFocus,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "number-pad";
  textContentType?: "emailAddress" | "password" | "newPassword" | "oneTimeCode";
  onFocus?: () => void;
}) {
  return (
    <View className="gap-1.5">
      <Text className="text-[11px] font-bold uppercase tracking-widest text-[#71717a]">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        onFocus={onFocus}
        className="h-13 rounded-xl bg-[#f4f4f5] px-4 text-base text-[#171717]"
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholderTextColor="#a1a1aa"
        secureTextEntry={secureTextEntry}
        textContentType={textContentType}
        value={value}
      />
    </View>
  );
}

export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const { isLoaded: isSignInLoaded, signIn, setActive: setSignInActive } = useSignIn();
  const { isLoaded: isSignUpLoaded, signUp, setActive: setSignUpActive } = useSignUp();
  const { startSSOFlow } = useSSO();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [screen, setScreen] = useState<Screen>("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const isReady = isSignInLoaded && isSignUpLoaded;
  const goToOtherMode = () =>
    router.replace(mode === "sign-in" ? "/(auth)/sign-up" : "/(auth)/sign-in");
  const resetMessages = () => setMessage("");

  const handleSocialSignIn = async (strategy: SocialStrategy) => {
    if (!isReady) return;
    setIsLoading(true);
    resetMessages();
    try {
      const { createdSessionId, setActive } = await startSSOFlow({ strategy });
      if (createdSessionId && setActive) await setActive({ session: createdSessionId });
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignIn = async () => {
    if (!isSignInLoaded || !signIn) return;
    if (!email.trim() || !password) {
      setMessage("Enter your email and password to continue.");
      return;
    }
    setIsLoading(true);
    resetMessages();
    try {
      const attempt = await signIn.create({ identifier: email.trim(), password });
      if (attempt.status === "complete" && attempt.createdSessionId) {
        await setSignInActive({ session: attempt.createdSessionId });
      } else if (attempt.status === "needs_second_factor") {
        setMessage(
          "This account has two-factor verification enabled. Enter the code from your authenticator app.",
        );
      } else if (attempt.status === "needs_client_trust") {
        setMessage("Additional verification is required. Check your email for a code.");
      } else if (attempt.status === "needs_new_password") {
        setMessage("You must set a new password before continuing.");
        setScreen("reset");
      } else {
        setMessage("Additional verification is required for this account.");
      }
    } catch (error) {
      const errMsg = getErrorMessage(error);
      if (errMsg.toLowerCase().includes("password") && errMsg.toLowerCase().includes("incorrect")) {
        setMessage("Incorrect email or password.");
      } else if (errMsg.toLowerCase().includes("verification")) {
        setMessage("Additional verification is required. Try resetting your password.");
      } else {
        setMessage(errMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async () => {
    if (!isSignUpLoaded || !signUp) return;
    if (!email.trim() || !password || !confirmPassword) {
      setMessage("Complete all fields to create your account.");
      return;
    }
    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }
    setIsLoading(true);
    resetMessages();
    try {
      const result = await signUp.create({ emailAddress: email.trim(), password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      if (result.status === "complete") setMessage("Your account is ready.");
      else {
        setVerificationSent(true);
        setMessage("Check your email for the verification code.");
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    if (!isSignUpLoaded || !signUp) return;
    if (!verificationCode.trim()) {
      setMessage("Enter the verification code from your email.");
      return;
    }
    setIsLoading(true);
    resetMessages();
    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: verificationCode.trim(),
      });
      if (result.status === "complete" && result.createdSessionId) {
        await setSignUpActive({ session: result.createdSessionId });
      } else {
        setMessage("That code was not accepted. Please try again.");
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!isSignInLoaded || !signIn) return;
    if (!email.trim()) {
      setMessage("Enter your account email first.");
      return;
    }
    setIsLoading(true);
    resetMessages();
    try {
      await signIn.create({
        strategy: "reset_password_email_code",
        identifier: email.trim(),
      });
      setScreen("reset");
      setMessage("We sent a password reset code to your email.");
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!isSignInLoaded || !signIn) return;
    if (!verificationCode.trim()) {
      setMessage("Enter the reset code sent to your email.");
      return;
    }
    if (!newPassword || newPassword !== confirmNewPassword) {
      setMessage("New passwords must match.");
      return;
    }
    setIsLoading(true);
    resetMessages();
    try {
      const result = await signIn.attemptFirstFactor({
        strategy: "reset_password_email_code",
        code: verificationCode.trim(),
        password: newPassword,
      });
      if (result.status === "complete" && result.createdSessionId) {
        await setSignInActive({ session: result.createdSessionId });
      } else {
        setMessage("Password was reset, but additional verification is required.");
      }
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  const submitLabel =
    screen === "forgot"
      ? "Send reset code"
      : screen === "reset"
        ? "Reset password"
        : mode === "sign-in"
          ? "Sign in"
          : verificationSent
            ? "Verify email"
            : "Create account";

  const submit =
    screen === "forgot"
      ? handleForgotPassword
      : screen === "reset"
        ? handleResetPassword
        : mode === "sign-in"
          ? handleSignIn
          : verificationSent
            ? handleVerifyEmail
            : handleSignUp;

  const heading =
    screen === "forgot"
      ? "Reset your password"
      : screen === "reset"
        ? "Enter reset code"
        : mode === "sign-in"
          ? "Sign in to Victor-Mart"
          : "Create your account";

  const subtitle =
    screen === "forgot"
      ? "Enter your email and we'll send you a reset code."
      : screen === "reset"
        ? "Check your email for the code, then set a new password."
        : mode === "sign-in"
          ? "Welcome back — sign in to keep exploring."
          : "Join the marketplace in a few seconds.";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#ffffff" }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 24}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 40,
          paddingBottom: Math.max(insets.bottom, 24) + 80,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View className="self-center w-full" style={{ maxWidth: 440 }}>
          <View className="items-center">
            <BrandMark />
          </View>

          <View className="mt-10">
            <Text className="text-center text-[26px] font-bold leading-8 text-[#171717]">
              {heading}
            </Text>
            <Text className="mt-2 text-center text-[15px] leading-5 text-[#71717a]">
              {subtitle}
            </Text>
          </View>

          {screen === "auth" && (
            <>
              <View className="gap-3 mt-8">
                <SocialButton
                  disabled={isLoading || !isReady}
                  icon={<GoogleIcon />}
                  label="Continue with Google"
                  onPress={() => void handleSocialSignIn("oauth_google")}
                />
                <SocialButton
                  disabled={isLoading || !isReady}
                  icon={<GithubIcon />}
                  label="Continue with GitHub"
                  onPress={() => void handleSocialSignIn("oauth_github")}
                />
              </View>

              <View className="flex-row items-center gap-3 my-6">
                <View className="h-px flex-1 bg-[#e5e5e5]" />
                <Text className="text-[11px] font-bold uppercase tracking-widest text-[#a1a1aa]">
                  or
                </Text>
                <View className="h-px flex-1 bg-[#e5e5e5]" />
              </View>
            </>
          )}

          <View className="gap-4">
            {(screen === "auth" || screen === "forgot") && (
              <Field
                keyboardType="email-address"
                label="Email"
                onChangeText={setEmail}
                textContentType="emailAddress"
                value={email}
                onFocus={() => scrollRef.current?.scrollTo({ y: 120, animated: true })}
              />
            )}

            {screen === "auth" && !verificationSent && (
              <Field
                label="Password"
                onChangeText={setPassword}
                secureTextEntry
                textContentType={mode === "sign-up" ? "newPassword" : "password"}
                value={password}
              />
            )}

            {screen === "auth" && mode === "sign-up" && !verificationSent && (
              <Field
                label="Confirm password"
                onChangeText={setConfirmPassword}
                secureTextEntry
                textContentType="newPassword"
                value={confirmPassword}
              />
            )}

            {screen === "auth" && verificationSent && (
              <Field
                keyboardType="number-pad"
                label="Verification code"
                onChangeText={setVerificationCode}
                textContentType="oneTimeCode"
                value={verificationCode}
              />
            )}

            {screen === "reset" && (
              <>
                <Field
                  keyboardType="number-pad"
                  label="Reset code"
                  onChangeText={setVerificationCode}
                  textContentType="oneTimeCode"
                  value={verificationCode}
                />
                <Field
                  label="New password"
                  onChangeText={setNewPassword}
                  secureTextEntry
                  textContentType="newPassword"
                  value={newPassword}
                />
                <Field
                  label="Confirm new password"
                  onChangeText={setConfirmNewPassword}
                  secureTextEntry
                  textContentType="newPassword"
                  value={confirmNewPassword}
                />
              </>
            )}
          </View>

          {message ? (
            <View className="mt-4 rounded-xl bg-[#f4f4f5] px-4 py-3">
              <Text
                accessibilityLiveRegion="polite"
                className="text-center text-[13px] font-medium text-[#52525b]"
              >
                {message}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={submitLabel}
            accessibilityState={{ disabled: isLoading || !isReady }}
            className="mt-6 h-12 items-center justify-center rounded-full bg-[#171717] active:bg-[#333333]"
            disabled={isLoading || !isReady}
            onPress={() => void submit()}
          >
            {isLoading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text className="text-[15px] font-bold text-white">{submitLabel}</Text>
            )}
          </Pressable>

          {screen === "auth" && mode === "sign-in" && (
            <Pressable
              onPress={() => {
                resetMessages();
                setScreen("forgot");
              }}
              className="self-center mt-4"
            >
              <Text className="text-sm font-bold text-[#171717]">Forgot password?</Text>
            </Pressable>
          )}

          {screen !== "auth" && (
            <Pressable
              onPress={() => {
                resetMessages();
                setVerificationCode("");
                setNewPassword("");
                setConfirmNewPassword("");
                setScreen("auth");
              }}
              className="mt-5 flex-row items-center self-center gap-1.5"
            >
              <Ionicons name="arrow-back" size={14} color="#171717" />
              <Text className="text-sm font-bold text-[#171717]">Back to sign in</Text>
            </Pressable>
          )}

          {screen === "auth" && (
            <View className="mt-8 border-t border-[#e5e5e5] pt-5">
              <View className="flex-row justify-center gap-1">
                <Text className="text-sm text-[#71717a]">
                  {mode === "sign-in" ? "Don't have an account?" : "Already have an account?"}
                </Text>
                <Pressable onPress={goToOtherMode}>
                  <Text className="text-sm font-bold text-[#171717]">
                    {mode === "sign-in" ? "Sign up" : "Sign in"}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {screen === "auth" && mode === "sign-up" && (
            <Text className="mt-6 text-center text-[11px] leading-4 text-[#a1a1aa]">
              By signing up, you agree to Victor-Mart's{" "}
              <Text className="font-semibold text-[#71717a]">Terms of Service</Text> and{" "}
              <Text className="font-semibold text-[#71717a]">Privacy Policy</Text>.
            </Text>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}