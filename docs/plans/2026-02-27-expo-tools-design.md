# Expo Tools Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add 4 Expo-specific MCP tools (`expo_open_preview_link`, `expo_find_view_by_testid`, `expo_tap_by_testid`, `expo_take_screenshot_by_testid`) to the appium-mcp server.

**Architecture:** New `src/tools/expo/` directory with 4 tool files + 1 shared helper. Two new command abstractions added to `src/command.ts` for `getElementAttribute` and `getElementTagName`. Tools registered in `src/tools/index.ts` following existing patterns.

**Tech Stack:** TypeScript, Zod, FastMCP, Appium drivers (UiAutomator2, XCUITest, WebDriver Client)

---

### Task 1: Add `getElementAttribute` and `getElementTagName` to command.ts

**Files:**
- Modify: `src/command.ts`

**Step 1: Add `getElementAttribute` function after `getElementText`**

Add to `src/command.ts`:

```typescript
/**
 * Get an attribute value from an element.
 *
 * @param driver - The driver instance to query.
 * @param elementUUID - Identifier of the element.
 * @param attributeName - Name of the attribute to retrieve.
 * @returns The attribute value as a string, or null.
 */
export async function getElementAttribute(
  driver: DriverInstance,
  elementUUID: string,
  attributeName: string
): Promise<string | null> {
  if (isAndroidUiautomator2DriverSession(driver)) {
    return await driver.getAttribute(attributeName, elementUUID);
  } else if (isXCUITestDriverSession(driver)) {
    return await driver.getAttribute(attributeName, elementUUID);
  }
  return await (driver as Client).getElementAttribute(elementUUID, attributeName);
}

/**
 * Get the tag name (type) of an element.
 *
 * @param driver - The driver instance to query.
 * @param elementUUID - Identifier of the element.
 * @returns The element's tag name / type.
 */
export async function getElementTagName(
  driver: DriverInstance,
  elementUUID: string
): Promise<string> {
  if (isAndroidUiautomator2DriverSession(driver)) {
    return await driver.getName(elementUUID);
  } else if (isXCUITestDriverSession(driver)) {
    return await driver.getName(elementUUID);
  }
  return await (driver as Client).getElementTagName(elementUUID);
}
```

**Step 2: Build to verify compilation**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(command): add getElementAttribute and getElementTagName abstractions
```

---

### Task 2: Create shared helper `src/tools/expo/find-by-testid.ts`

**Files:**
- Create: `src/tools/expo/find-by-testid.ts`

**Step 1: Create the shared helper**

```typescript
import {
  getDriver,
  getPlatformName,
  isAndroidUiautomator2DriverSession,
  isRemoteDriverSession,
  PLATFORM,
} from '../../session-store.js';
import type { DriverInstance } from '../../session-store.js';
import {
  getElementText,
  getElementRect,
  getElementAttribute,
  getElementTagName,
} from '../../command.js';

/** Element UUID key used in WebDriver protocol */
const W3C_ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';

export interface ElementInfo {
  elementUUID: string;
  testID: string;
  text: string | null;
  type: string;
  rect: { x: number; y: number; width: number; height: number };
  displayed: boolean;
}

/**
 * Find an element by React Native testID using platform-aware locator strategies.
 *
 * - iOS: testID maps to accessibilityIdentifier → use 'accessibility id' strategy
 * - Android: testID maps to resource-id (without package prefix) → use UiAutomator resourceId selector
 *
 * @returns The W3C element object from which the UUID can be extracted.
 */
export async function findElementByTestId(
  driver: DriverInstance,
  testID: string
): Promise<Record<string, string>> {
  let strategy: string;
  let selector: string;

  if (isAndroidUiautomator2DriverSession(driver)) {
    strategy = '-android uiautomator';
    selector = `new UiSelector().resourceId("${testID}")`;
  } else if (isRemoteDriverSession(driver)) {
    const platform = getPlatformName(driver);
    if (platform === PLATFORM.android) {
      strategy = '-android uiautomator';
      selector = `new UiSelector().resourceId("${testID}")`;
    } else {
      strategy = 'accessibility id';
      selector = testID;
    }
  } else {
    // iOS (XCUITest)
    strategy = 'accessibility id';
    selector = testID;
  }

  return await driver.findElement(strategy, selector);
}

/**
 * Extract the element UUID from a W3C element response.
 */
export function extractElementUUID(
  element: Record<string, string>
): string {
  const uuid =
    element[W3C_ELEMENT_KEY] ??
    (element as unknown as { ELEMENT?: string }).ELEMENT;
  if (!uuid) {
    throw new Error('Element was returned without a valid element ID');
  }
  return uuid;
}

/**
 * Find an element by testID and return rich element information.
 */
export async function findElementByTestIdWithInfo(
  driver: DriverInstance,
  testID: string
): Promise<ElementInfo> {
  const element = await findElementByTestId(driver, testID);
  const elementUUID = extractElementUUID(element);

  const [text, rect, displayed, type] = await Promise.all([
    getElementText(driver, elementUUID).catch(() => null),
    getElementRect(driver, elementUUID),
    getElementAttribute(driver, elementUUID, 'displayed').then(
      (val) => val === 'true'
    ).catch(() => true),
    getElementTagName(driver, elementUUID).catch(() => 'unknown'),
  ]);

  return {
    elementUUID,
    testID,
    text,
    type,
    rect,
    displayed,
  };
}
```

**Step 2: Build to verify compilation**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): add shared findElementByTestId helper with platform-aware strategies
```

---

### Task 3: Create `src/tools/expo/open-preview-link.ts`

**Files:**
- Create: `src/tools/expo/open-preview-link.ts`

**Step 1: Create the tool**

```typescript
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
      .describe(
        'Expo deep link URL to open (e.g. exp+myapp://expo-development-client/?url=https://u.expo.dev/...)'
      ),
  });

  server.addTool({
    name: 'expo_open_preview_link',
    description:
      'Open an Expo EAS Update preview deep link on the device. Requires Expo Go or a compatible development build to be installed.',
    parameters: schema,
    annotations: {
      readOnlyHint: false,
      openWorldHint: false,
    },
    execute: async (args: z.infer<typeof schema>) => {
      const { link } = args;
      const driver = await getDriver();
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
          await (driver as XCUITestDriver).mobileDeepLink(link, undefined);
        } else {
          throw new Error('Unsupported driver for opening Expo preview link');
        }

        return {
          content: [
            {
              type: 'text',
              text: `Successfully opened Expo preview link: "${link}"`,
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
```

**Step 2: Build to verify**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): add expo_open_preview_link tool
```

---

### Task 4: Create `src/tools/expo/find-view-by-testid.ts`

**Files:**
- Create: `src/tools/expo/find-view-by-testid.ts`

**Step 1: Create the tool**

```typescript
import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import { findElementByTestIdWithInfo } from './find-by-testid.js';

export default function findViewByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe('The React Native testID prop value to search for'),
  });

  server.addTool({
    name: 'expo_find_view_by_testid',
    description:
      'Find a React Native view by its testID prop and return element UUID with detailed properties (text, type, bounds, visibility). The returned elementUUID can be used with other appium_* interaction tools.',
    parameters: schema,
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    execute: async (
      args: z.infer<typeof schema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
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
              text: JSON.stringify(info, null, 2),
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
```

**Step 2: Build to verify**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): add expo_find_view_by_testid tool
```

---

### Task 5: Create `src/tools/expo/tap-by-testid.ts`

**Files:**
- Create: `src/tools/expo/tap-by-testid.ts`

**Step 1: Create the tool**

```typescript
import type { ContentResult, FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import { elementClick } from '../../command.js';
import {
  findElementByTestId,
  extractElementUUID,
} from './find-by-testid.js';
import { getElementText, getElementTagName } from '../../command.js';

export default function tapByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe('The React Native testID prop value of the element to tap'),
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
    execute: async (
      args: z.infer<typeof schema>,
      _context: Record<string, unknown> | undefined
    ): Promise<ContentResult> => {
      const driver = getDriver();
      if (!driver) {
        throw new Error('No driver found');
      }

      try {
        const element = await findElementByTestId(driver, args.testID);
        const elementUUID = extractElementUUID(element);
        await elementClick(driver, elementUUID);

        // Get context info for the response
        const [text, type] = await Promise.all([
          getElementText(driver, elementUUID).catch(() => null),
          getElementTagName(driver, elementUUID).catch(() => 'unknown'),
        ]);

        const label = text ? `'${text}' ` : '';
        return {
          content: [
            {
              type: 'text',
              text: `Tapped ${label}(${type}) with testID "${args.testID}"`,
            },
          ],
        };
      } catch (err: any) {
        return {
          content: [
            {
              type: 'text',
              text: `Failed to tap view with testID "${args.testID}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
```

**Step 2: Build to verify**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): add expo_tap_by_testid tool
```

---

### Task 6: Create `src/tools/expo/take-screenshot-by-testid.ts`

**Files:**
- Create: `src/tools/expo/take-screenshot-by-testid.ts`

**Step 1: Create the tool**

```typescript
import type { FastMCP } from 'fastmcp';
import { z } from 'zod';
import { getDriver } from '../../session-store.js';
import {
  findElementByTestId,
  extractElementUUID,
} from './find-by-testid.js';
import { executeScreenshot } from '../interactions/screenshot.js';
import { getElementRect, getElementTagName } from '../../command.js';

export default function takeScreenshotByTestId(server: FastMCP): void {
  const schema = z.object({
    testID: z
      .string()
      .describe(
        'The React Native testID prop value of the element to screenshot'
      ),
    maxWidth: z
      .number()
      .optional()
      .describe(
        'Optional maximum width in pixels to resize the screenshot. Aspect ratio is preserved.'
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
    execute: async (args: z.infer<typeof schema>): Promise<any> => {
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
              text: `Failed to take screenshot of view with testID "${args.testID}". err: ${err.toString()}`,
            },
          ],
        };
      }
    },
  });
}
```

**Step 2: Build to verify**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): add expo_take_screenshot_by_testid tool
```

---

### Task 7: Register Expo tools in `src/tools/index.ts`

**Files:**
- Modify: `src/tools/index.ts`

**Step 1: Add imports and registration**

Add imports after the existing import block:

```typescript
import openPreviewLink from './expo/open-preview-link.js';
import findViewByTestId from './expo/find-view-by-testid.js';
import tapByTestId from './expo/tap-by-testid.js';
import takeScreenshotByTestId from './expo/take-screenshot-by-testid.js';
```

Add registration in `registerTools` function, before the `log.info('All tools registered')` line:

```typescript
  // Expo Tools
  openPreviewLink(server);
  findViewByTestId(server);
  tapByTestId(server);
  takeScreenshotByTestId(server);
```

**Step 2: Build to verify**

Run: `npm run build`
Expected: No errors

**Step 3: Commit**

```
feat(expo): register all expo tools in tool index
```

---

### Task 8: Write tests for shared helper

**Files:**
- Create: `src/tests/expo-find-by-testid.test.ts`

**Step 1: Write tests for `findElementByTestId` platform-aware strategy selection**

```typescript
import { describe, test, expect, jest } from '@jest/globals';

/**
 * Test the platform-aware strategy selection logic for finding elements by testID.
 *
 * These tests validate the core logic without importing the actual module
 * (which has heavy Appium dependencies), following the project's test pattern.
 */

interface MockDriver {
  findElement: jest.Mock;
  getAttribute?: jest.Mock;
  getName?: jest.Mock;
  getText?: jest.Mock;
  getElementRect?: jest.Mock;
}

type Platform = 'android' | 'ios';

/**
 * Local implementation of the platform-aware strategy selection.
 * Mirrors the logic in src/tools/expo/find-by-testid.ts
 */
function getStrategyAndSelector(
  platform: Platform,
  testID: string
): { strategy: string; selector: string } {
  if (platform === 'android') {
    return {
      strategy: '-android uiautomator',
      selector: `new UiSelector().resourceId("${testID}")`,
    };
  }
  return {
    strategy: 'accessibility id',
    selector: testID,
  };
}

const W3C_ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';

function extractElementUUID(element: Record<string, string>): string {
  const uuid =
    element[W3C_ELEMENT_KEY] ??
    (element as unknown as { ELEMENT?: string }).ELEMENT;
  if (!uuid) {
    throw new Error('Element was returned without a valid element ID');
  }
  return uuid;
}

describe('getStrategyAndSelector', () => {
  test('should use UiAutomator resourceId strategy for Android', () => {
    const result = getStrategyAndSelector('android', 'submitButton');
    expect(result.strategy).toBe('-android uiautomator');
    expect(result.selector).toBe(
      'new UiSelector().resourceId("submitButton")'
    );
  });

  test('should use accessibility id strategy for iOS', () => {
    const result = getStrategyAndSelector('ios', 'submitButton');
    expect(result.strategy).toBe('accessibility id');
    expect(result.selector).toBe('submitButton');
  });

  test('should handle testID with special characters on Android', () => {
    const result = getStrategyAndSelector('android', 'my-button_123');
    expect(result.selector).toBe(
      'new UiSelector().resourceId("my-button_123")'
    );
  });

  test('should handle testID with special characters on iOS', () => {
    const result = getStrategyAndSelector('ios', 'my-button_123');
    expect(result.selector).toBe('my-button_123');
  });
});

describe('extractElementUUID', () => {
  test('should extract UUID from W3C element response', () => {
    const element = { [W3C_ELEMENT_KEY]: 'uuid-123' };
    expect(extractElementUUID(element)).toBe('uuid-123');
  });

  test('should fall back to ELEMENT key (legacy)', () => {
    const element = { ELEMENT: 'legacy-uuid-456' } as any;
    expect(extractElementUUID(element)).toBe('legacy-uuid-456');
  });

  test('should throw when no UUID found', () => {
    expect(() => extractElementUUID({})).toThrow(
      'Element was returned without a valid element ID'
    );
  });
});
```

**Step 2: Run tests to verify they pass**

Run: `npx jest src/tests/expo-find-by-testid.test.ts --verbose`
Expected: All tests PASS

**Step 3: Commit**

```
test(expo): add tests for testID strategy selection and UUID extraction
```

---

### Task 9: Final build and verification

**Step 1: Full build**

Run: `npm run build`
Expected: Clean build, no errors

**Step 2: Run all tests**

Run: `npx jest --verbose`
Expected: All tests pass

**Step 3: Verify tool count in MCP inspection**

Run: `npm run inspect` (optional, requires MCP inspector)
Expected: New expo tools visible in tool list
