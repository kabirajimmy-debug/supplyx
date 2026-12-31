import * as React from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Heading,
} from "@react-email/components";

interface TransportQuoteAcceptedTemplateProps {
  companyName: string;
  jobNumber: string | null;
  cargoDescription: string;
  originLocation: string;
  destLocation: string;
  price: string;
  currency: string;
}

export const TransportQuoteAcceptedTemplate: React.FC<TransportQuoteAcceptedTemplateProps> = ({
  companyName,
  jobNumber,
  cargoDescription,
  originLocation,
  destLocation,
  price,
  currency,
}) => (
  <Html>
    <Head />
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Your quote has been accepted</Heading>
        <Text style={text}>Hi {companyName},</Text>
        <Text style={text}>
          Your quote of <strong>{currency} {price}</strong> for transport job <strong>{jobNumber ?? ""}</strong> has
          been accepted. This job is now booked with you.
        </Text>
        <Text style={text}>
          <strong>Cargo:</strong> {cargoDescription}
          <br />
          <strong>Route:</strong> {originLocation} &rarr; {destLocation}
        </Text>
        <Text style={text}>
          The shipper will reach out directly using the contact details you submitted to confirm pickup and delivery
          arrangements.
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
