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

interface OrgInviteTemplateProps {
  orgName: string;
  inviteeName: string;
  roleName: string;
  url: string;
}

export const OrgInviteTemplate: React.FC<OrgInviteTemplateProps> = ({ orgName, inviteeName, roleName, url }) => (
  <Html>
    <Head />
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>You&apos;ve been invited to Global Supply Chain Cloud</Heading>
        <Text style={text}>Hi {inviteeName},</Text>
        <Text style={text}>
          You&apos;ve been invited to join <strong>{orgName}</strong> on Global Supply Chain Cloud as a{" "}
          <strong>{roleName}</strong>.
        </Text>
        <Button style={button} href={url}>
          Set up your account
        </Button>
        <Text style={text}>This link expires in 7 days.</Text>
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
  backgroundColor: "#111B3A",
  borderRadius: "6px",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: "600",
  textDecoration: "none",
  padding: "12px 20px",
  display: "inline-block",
  margin: "16px 0",
};
