import * as React from "react"
import { Html, Head, Body, Container, Text, Heading } from "@react-email/components"

interface DocumentTemplateProps {
  heading: string
  message: string
  orgName: string
  senderName: string
}

/** Cover email for a document sent from the system; the document itself is attached as a PDF. */
export const DocumentTemplate: React.FC<DocumentTemplateProps> = ({ heading, message, orgName, senderName }) => (
  <Html>
    <Head />
    <Body style={{ backgroundColor: "#ffffff", fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif' }}>
      <Container style={{ margin: "0 auto", padding: "20px 0 48px", width: "560px" }}>
        <Heading style={{ fontSize: "20px", fontWeight: "bold", paddingTop: "24px", paddingBottom: "8px" }}>{heading}</Heading>
        {message.split(/\n{2,}/).map((p, i) => (
          <Text key={i} style={{ fontSize: "15px", lineHeight: "24px", color: "#1a1a1a", whiteSpace: "pre-line" }}>
            {p}
          </Text>
        ))}
        <Text style={{ fontSize: "15px", lineHeight: "24px", color: "#1a1a1a" }}>
          {senderName}
          <br />
          {orgName}
        </Text>
        <Text style={{ fontSize: "12px", color: "#6b6660" }}>The document is attached as a PDF.</Text>
      </Container>
    </Body>
  </Html>
)
