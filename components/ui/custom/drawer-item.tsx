import { Drawer, DrawerHeader, DrawerContent, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { ItemContent, ItemTitle, Item, ItemActions, ItemMedia } from "@/components/ui/item"
import { ChevronRightIcon } from "lucide-react"
import { CodeBlock } from '@/components/ui/shadcn-io/ai/code-block';


// biome-ignore lint/suspicious/noExplicitAny: <explanation>
export const DrawerItem = ({ data, title, content }: { title: string, content: string, data: any }) => {
  return (
    <Drawer>
      <DrawerTrigger>
      <Item size="sm">
          <ItemContent>
            <ItemTitle>{content}</ItemTitle>
          </ItemContent>
          <ItemActions>
            <ChevronRightIcon className="size-4" />
          </ItemActions>
        </Item>
      </DrawerTrigger>
      <DrawerContent className="max-h-[80%]">
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <div className="rounded-md bg-muted/50 h-full overflow-y-auto">
          <CodeBlock code={JSON.stringify(data, null, 2)} language="json" />
        </div>
      </DrawerContent>
    </Drawer>
  )
}