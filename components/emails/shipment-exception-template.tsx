import * as React from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Text,
  Heading,
  Section,
} from "@react-email/components";

interface ShipmentExceptionTemplateProps {
  shipmentId: string;
  poNumber: string | null;
  status: string;
  reason: string;
  originPort: string;
  destPort: string;
  eta: string | null;
}

export const ShipmentExceptionTemplate: React.FC<ShipmentExceptionTemplateProps> = ({
  shipmentId,
  poNumber,
  status,
  reason,
  originPort,
  destPort,
  eta,
}) => (
  <Html>
    <Head />
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Shipment exception</Heading>
        <Text style={text}>
          Shipment {poNumber ? `for ${poNumber}` : `#${shipmentId.slice(-6)}`} needs attention: {reason}
        </Text>
        <Section style={box}>
          <Text style={row}><strong>Shipment ID:</strong> {shipmentId}</Text>
          {poNumber && <Text style={row}><strong>Purchase order:</strong> {poNumber}</Text>}
          <Text style={row}><strong>Route:</strong> {originPort} &rarr; {destPort}</Text>
          <Text style={row}><strong>Current status:</strong> {status.replaceAll("_", " ")}</Text>
          <Text style={row}><strong>ETA:</strong> {eta ?? "Not set"}</Text>
        </Section>
        <Text style={text}>Review it in Global Supply Chain Cloud under Logistics &gt; Shipments.</Text>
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

const box = {
  background: "#f4f4f4",
  borderRadius: "4px",
  margin: "16px 0",
  padding: "16px",
};

const row = {
  fontSize: "14px",
  lineHeight: "22px",
  margin: "4px 0",
};
