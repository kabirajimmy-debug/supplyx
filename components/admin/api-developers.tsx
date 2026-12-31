"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ApiKeysPanel } from "@/components/admin/api-keys-panel"
import { ApiDocs } from "@/components/admin/api-docs"

/** Administration → API & Developers: manage integration API keys and read the API documentation. */
export function ApiDevelopers() {
  return (
    <Tabs defaultValue="keys">
      <TabsList>
        <TabsTrigger value="keys">API keys</TabsTrigger>
        <TabsTrigger value="docs">Documentation</TabsTrigger>
      </TabsList>
      <TabsContent value="keys" className="pt-4">
        <ApiKeysPanel />
      </TabsContent>
      <TabsContent value="docs" className="pt-4">
        <ApiDocs />
      </TabsContent>
    </Tabs>
  )
}
