import {
  Heading,
  Preview,
  Section,
  Text,
} from "react-email";
import * as React from "react";
import { EmailLayout } from "./email-layout";

interface TwoFactorEmailProps {
  userName?: string;
  otpCode?: string;
}

export const TwoFactorEmail = ({
  userName = "Admin",
  otpCode = "123456",
}: TwoFactorEmailProps) => {
  const firstName = userName.trim().split(/\s+/)[0] || "there";
  const cleanCode = String(otpCode).trim();
  const digits = cleanCode.split("");

  return (
    <EmailLayout>
      <Preview>Your WunkatHomes Admin Verification Code: {cleanCode}</Preview>

      <Heading className="text-[24px] font-semibold text-[#111827] m-0 mb-6 tracking-tight leading-tight">
        Login verification
      </Heading>

      <Text className="text-[15px] leading-[26px] text-[#4B5563] mb-6">
        Hi {firstName},
      </Text>

      <Text className="text-[15px] leading-[26px] text-[#4B5563] mb-8">
        We detected a login attempt to the WunkatHomes Admin Portal. Please enter the 6-digit verification code below to complete your login:
      </Text>

      <Section className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-4 py-7 mb-8 text-center">
        <table
          role="presentation"
          cellPadding={0}
          cellSpacing={0}
          style={{ margin: "0 auto", borderCollapse: "separate" }}
        >
          <tbody>
            <tr>
              {digits.map((digit, index) => (
                <React.Fragment key={index}>
                  <td
                    align="center"
                    valign="middle"
                    style={{
                      width: "44px",
                      height: "52px",
                      backgroundColor: "#FFFFFF",
                      border: "1.5px solid #D1D5DB",
                      borderRadius: "10px",
                      fontSize: "24px",
                      fontWeight: 700,
                      color: "#111827",
                      fontFamily:
                        'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                      textAlign: "center",
                      lineHeight: "50px",
                    }}
                  >
                    {digit}
                  </td>
                  {index < digits.length - 1 && (
                    <td style={{ width: "8px" }} aria-hidden="true" />
                  )}
                </React.Fragment>
              ))}
            </tr>
          </tbody>
        </table>

        <Text className="text-[12px] leading-[18px] text-[#6B7280] m-0 mt-5 mb-2">
          Double-click or tap and hold to copy the full code:
        </Text>

        <div style={{ textAlign: "center" }}>
          <span
            style={{
              display: "inline-block",
              backgroundColor: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: "6px",
              padding: "6px 14px",
              fontSize: "14px",
              fontWeight: 600,
              letterSpacing: "0.2em",
              color: "#111827",
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
              userSelect: "all",
              WebkitUserSelect: "all",
            }}
          >
            {cleanCode}
          </span>
        </div>
      </Section>

      <Text className="text-[15px] leading-[26px] text-[#4B5563] mb-6">
        This code will expire in 5 minutes. If you did not attempt to log in, please ignore this email or secure your account immediately.
      </Text>
    </EmailLayout>
  );
};

export default TwoFactorEmail;
