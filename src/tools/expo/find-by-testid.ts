import {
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

const W3C_ELEMENT_KEY = 'element-6066-11e4-a52e-4f735466cecf';

export interface ElementInfo {
  elementUUID: string;
  testID: string;
  text: string | null;
  type: string;
  rect: { x: number; y: number; width: number; height: number };
  displayed: boolean;
}

export async function findElementByTestId(
  driver: DriverInstance,
  testID: string
): Promise<Record<string, string>> {
  let strategy: string;
  let selector: string;

  const escapedTestID = testID.replace(/"/g, '\\"');

  if (isAndroidUiautomator2DriverSession(driver)) {
    strategy = '-android uiautomator';
    selector = `new UiSelector().resourceId("${escapedTestID}")`;
  } else if (isRemoteDriverSession(driver)) {
    const platform = getPlatformName(driver);
    if (platform === PLATFORM.android) {
      strategy = '-android uiautomator';
      selector = `new UiSelector().resourceId("${escapedTestID}")`;
    } else {
      strategy = 'accessibility id';
      selector = testID;
    }
  } else {
    strategy = 'accessibility id';
    selector = testID;
  }

  return await driver.findElement(strategy, selector);
}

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
      (val) => val !== 'false'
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
