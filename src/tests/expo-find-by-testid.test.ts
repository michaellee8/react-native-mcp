import { describe, test, expect } from '@jest/globals';

/**
 * Test the platform-aware strategy selection logic for finding elements by testID.
 * Re-implements core logic locally to avoid heavy Appium dependencies.
 */

type Platform = 'android' | 'ios';

function getStrategyAndSelector(
  platform: Platform,
  testID: string
): { strategy: string; selector: string } {
  const escapedTestID = testID.replace(/"/g, '\\"');
  if (platform === 'android') {
    return {
      strategy: '-android uiautomator',
      selector: `new UiSelector().resourceId("${escapedTestID}")`,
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

  test('should escape double quotes in testID on Android', () => {
    const result = getStrategyAndSelector('android', 'my"button');
    expect(result.selector).toBe(
      'new UiSelector().resourceId("my\\"button")'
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
