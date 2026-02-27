import { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import { findElementByTestId, extractElementUUID } from './find-by-testid.js';
import { executeScreenshot } from '../interactions/screenshot.js';

export default function takeScreenshotByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe(
        'The testID prop of the React Native view to screenshot'
      ),
    maxWidth: z
      .number()
      .optional()
      .describe(
        'Optional maximum width in pixels to resize the screenshot. The aspect ratio is preserved. Useful for reducing token usage when sending screenshots to LLMs.'
      ),
  });

  server.addTool({
    name: 'expo_take_screenshot_by_testid',
    description:
      'Find a React Native view by its testID prop and take a screenshot of that specific element.',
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
        return await executeScreenshot({
          elementId: elementUUID,
          maxWidth: args.maxWidth,
        });
      } catch (err: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to take screenshot of element with testID "${args.testID}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
