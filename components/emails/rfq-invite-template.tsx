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

interface RfqInviteTemplateProps {
  supplierName: string;
  orgName: string;
  rfqTitle: string;
  dueDate: string | null;
  url: string;
}

export const RfqInviteTemplate: React.FC<RfqInviteTemplateProps> = ({ supplierName, orgName, rfqTitle, dueDate, url }) => (
  <Html>
    <Head />
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Request for Quotation</Heading>
        <Text style={text}>Hi {supplierName},</Text>
        <Text style={text}>
          <strong>{orgName}</strong> has invited you to quote on <strong>{rfqTitle}</strong>. Full details are attached as a PDF.
          {dueDate && ` Please submit your quotation by ${dueDate}.`}
        </Text>
        <Button style={button} href={url}>
          Submit your quotation
        </Button>
        <Text style={text}>
          The button above takes you to a page where you can enter your unit price, lead time, and minimum order quantity for each line
          item — no account needed.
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
  backgroundColor: "#111827",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "600",
  textDecoration: "none",
  padding: "12px 20px",
  display: "inline-block",
  margin: "16px 0",
};
