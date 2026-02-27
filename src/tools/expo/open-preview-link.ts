import { FastMCP } from 'fastmcp';
import { z } from 'zod';
import {
  getDriver,
  getPlatformName,
  isRemoteDriverSession,
  isAndroidUiautomator2DriverSession,
  isXCUITestDriverSession,
  PLATFORM,
} from '../../session-store.js';
import { execute } from '../../command.js';
import type { AndroidUiautomator2Driver } from 'appium-uiautomator2-driver';
import type { XCUITestDriver } from 'appium-xcuitest-driver';

export default function openPreviewLink(server: FastMCP): void {
  const schema = z.object({
    link: z
      .string()
      .describe('The Expo EAS Update preview deep link URL to open'),
  });

  server.addTool({
    name: 'expo_open_preview_link',
    description:
      'Open an Expo EAS Update preview deep link on the device.',
    parameters: schema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (args: z.infer<typeof schema>) => {
      const { link } = args;
      const driver = getDriver();
      if (!driver) {
        throw new Error('No driver found');
      }
      try {
        if (isRemoteDriverSession(driver)) {
          const platform = getPlatformName(driver);
          if (platform === PLATFORM.android) {
            await execute(driver, 'mobile: deepLink', { url: link });
          } else if (platform === PLATFORM.ios) {
            await execute(driver, 'mobile: deepLink', { url: link });
          } else {
            throw new Error(
              `Unsupported platform: ${platform}. Only Android and iOS are supported.`
            );
          }
        } else if (isAndroidUiautomator2DriverSession(driver)) {
          await (driver as AndroidUiautomator2Driver).mobileDeepLink(
            link,
            undefined,
            true
          );
        } else if (isXCUITestDriverSession(driver)) {
          await (driver as XCUITestDriver).mobileDeepLink(
            link,
            undefined
          );
        } else {
          throw new Error('Unsupported driver for deep link');
        }

        return {
          content: [
            {
              type: 'text',
              text: `Successfully opened Expo preview link "${link}"`,
            },
          ],
        };
      } catch (err: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to open Expo preview link "${link}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
