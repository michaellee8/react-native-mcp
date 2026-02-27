import { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import { findElementByTestIdWithInfo } from './find-by-testid.js';

export default function findViewByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe('The testID prop of the React Native view to find'),
  });

  server.addTool({
    name: 'expo_find_view_by_testid',
    description:
      'Find a React Native view by its testID prop and return element UUID with detailed properties.',
    parameters: schema,
    annotations: {
      readOnlyHint: true,
    },
    execute: async (args: z.infer<typeof schema>) => {
      const driver = getDriver();
      if (!driver) {
        throw new Error('No driver found');
      }

      try {
        const info = await findElementByTestIdWithInfo(driver, args.testID);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(info),
            },
          ],
        };
      } catch (err: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to find view with testID "${args.testID}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
