import * as React from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Heading,
  Button,
} from "@react-email/components";

interface SustainabilityRequestTemplateProps {
  supplierName: string;
  orgName: string;
  url: string;
}

export const SustainabilityRequestTemplate: React.FC<SustainabilityRequestTemplateProps> = ({ supplierName, orgName, url }) => (
  <Html>
    <Head />
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Sustainability data request</Heading>
        <Text style={text}>Hi {supplierName},</Text>
        <Text style={text}>
          <strong>{orgName}</strong> is asking you to share information about your environmental, social, and
          governance (ESG) practices as one of their suppliers.
        </Text>
        <Button style={button} href={url}>
          Submit your sustainability information
        </Button>
        <Text style={text}>
          The button above takes you to a short questionnaire covering energy, waste, labor practices, and
          governance policies, plus the option to attach supporting certificates — no account needed. Answer only
          what you know; every field is optional.
        </Text>
      </Container>
    </Body>
  </Html>
);

const main = {
  backgroundColor: "#ffffff",
  fontFamily:
    '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Oxygen-Sans,Ubuntu,Cantarell,"Helvetica Neue",sans-serif',
};

const container = {
  margin: "0 auto",
  padding: "20px 0 48px",
  width: "560px",
};

const h1 = {
  fontSize: "24px",
  fontWeight: "bold",
  paddingTop: "32px",
  paddingBottom: "16px",
};

const text = {
  fontSize: "16px",
  lineHeight: "26px",
};

const button = {
  backgroundColor: "#0f766e",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "600",
  textDecoration: "none",
  padding: "12px 20px",
  display: "inline-block",
  margin: "16px 0",
};
