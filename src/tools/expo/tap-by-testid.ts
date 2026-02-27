import { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import { findElementByTestId, extractElementUUID } from './find-by-testid.js';
import {
  elementClick,
  getElementText,
  getElementTagName,
} from '../../command.js';

export default function tapByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe('The testID prop of the React Native view to tap'),
  });

  server.addTool({
    name: 'expo_tap_by_testid',
    description:
      'Find a React Native view by its testID prop and tap it in a single action.',
    parameters: schema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (args: z.infer<typeof schema>) => {
      const driver = getDriver();
      if (!driver) {
        throw new Error('No driver found');
      }

      try {
        const element = await findElementByTestId(driver, args.testID);
        const elementUUID = extractElementUUID(element);
        await elementClick(driver, elementUUID);

        const [text, type] = await Promise.all([
          getElementText(driver, elementUUID).catch(() => null),
          getElementTagName(driver, elementUUID).catch(() => 'unknown'),
        ]);

        const textPart = text ? `'${text}' ` : '';
        return {
          content: [
            {
              type: 'text',
              text: `Tapped ${textPart}(${type}) with testID "${args.testID}"`,
            },
          ],
        };
      } catch (err: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to tap element with testID "${args.testID}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
