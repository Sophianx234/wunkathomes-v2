import * as React from "react";
import { Heading, Text, Section } from "react-email";
import { EmailLayout } from "./email-layout";

export default function LeaseActivationEmail({
  pin,
  propertyTitle,
  userName,
}: {
  pin: string;
  propertyTitle: string;
  userName?: string;
}) {
  const firstName = userName?.trim().split(/\s+/)[0] || "there";

  return (
    <EmailLayout>
      <Heading className="text-[20px] font-semibold text-[#111827] mb-6">
        Your Room Is Ready
      </Heading>
      <Text className="text-[14px] leading-[22px] text-[#4B5563] mb-4">
        Hi {firstName},
      </Text>
      <Text className="text-[14px] leading-[22px] text-[#4B5563] mb-6">
        Your stay at <strong>{propertyTitle}</strong> is now officially active.
      </Text>
      {(!pin || pin.includes("N/A")) ? (
        <Section className="bg-zinc-50 border border-zinc-200 rounded-lg p-6 text-center mb-6">
          <Text className="text-[16px] font-semibold text-[#111827] m-0 mb-2">Physical Keys Required</Text>
          <Text className="text-[14px] text-[#4B5563] m-0">This property uses physical keys for entry. Please collect them from the property manager or front desk.</Text>
        </Section>
      ) : (
        <>
          <Text className="text-[14px] leading-[22px] text-[#4B5563] mb-4">
            Here is your personal door PIN to enter your room:
          </Text>
          <Section className="bg-black rounded-lg p-6 text-center mb-6">
            <Text className="text-white text-[32px] font-mono font-bold m-0 tracking-[0.2em]">{pin}</Text>
          </Section>
        </>
      )}
      <Text className="text-[12px] text-[#9CA3AF]">
        Please keep this PIN private and do not share it with anyone else.
      </Text>
    </EmailLayout>
  );
}
