import { Badge, BlockStack, Box, Button, Card, Icon, InlineStack, ProgressBar, Text } from "@shopify/polaris";
import { CheckCircleIcon } from "@shopify/polaris-icons";
import { useEffect, useState } from "react";

import type { SetupStep } from "../lib/setup";

const HIDDEN_KEY = "forelark.setupGuideHidden";

/** The first-run checklist. It goes away once every step is done, or when the merchant hides it. */
export function SetupGuide({ steps }: { steps: SetupStep[] }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(HIDDEN_KEY) === "1");
    } catch {
      // Storage can be blocked inside the admin; the guide then simply stays.
    }
  }, []);

  const done = steps.filter((step) => step.done).length;
  if (hidden || done === steps.length) {
    return null;
  }
  const next = steps.find((step) => !step.done);
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      // Hidden for this visit only.
    }
  };

  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center" gap="200">
          <InlineStack gap="200" blockAlign="center">
            <Text as="h2" variant="headingMd">
              Get set up
            </Text>
            <Badge>{`${done} of ${steps.length} done`}</Badge>
          </InlineStack>
          <Button variant="plain" onClick={hide}>
            Hide
          </Button>
        </InlineStack>
        <ProgressBar progress={(done / steps.length) * 100} size="small" tone="success" ariaLabelledBy="setup-progress" />
        <span id="setup-progress" hidden>
          Setup progress
        </span>
        <BlockStack gap="100">
          {steps.map((step) => (
            <Box key={step.id} padding="200" borderRadius="200" background={step === next ? "bg-surface-secondary" : undefined}>
              <InlineStack gap="300" blockAlign="start" wrap={false}>
                <Box minWidth="20px">
                  {step.done ? (
                    <Icon source={CheckCircleIcon} tone="success" accessibilityLabel="Done" />
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 20 20" role="img" aria-label="To do">
                      <circle cx="10" cy="10" r="7" fill="none" stroke="#8a8a8a" strokeWidth="1.5" strokeDasharray="3 2.5" />
                    </svg>
                  )}
                </Box>
                <BlockStack gap="150">
                  <Text as="p" fontWeight={step.done ? "regular" : "semibold"} tone={step.done ? "subdued" : undefined}>
                    {step.title}
                  </Text>
                  {step === next && (
                    <>
                      <Text as="p" tone="subdued">
                        {step.detail}
                      </Text>
                      {step.action && (
                        <InlineStack>
                          <Button url={step.action.url} variant="primary">
                            {step.action.label}
                          </Button>
                        </InlineStack>
                      )}
                    </>
                  )}
                </BlockStack>
              </InlineStack>
            </Box>
          ))}
        </BlockStack>
      </BlockStack>
    </Card>
  );
}
