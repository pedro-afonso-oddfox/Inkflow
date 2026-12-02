import 'react-native-gesture-handler/jestSetup';

// Silence expected console warnings during tests
jest.spyOn(console, 'warn').mockImplementation(() => {});
jest.spyOn(console, 'error').mockImplementation(() => {});

// Define React Native globals
global.__DEV__ = true;

// Mock React Native completely
jest.mock('react-native', () => ({
  NativeModules: {},
  Platform: {
    OS: 'ios',
    select: jest.fn(),
    Version: 1,
  },
  Dimensions: {
    get: jest.fn(() => ({ width: 375, height: 667 })),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
  StyleSheet: {
    create: jest.fn((styles) => styles),
    flatten: jest.fn((style) => style || {}),
    absoluteFillObject: { position: 'absolute', top: 0, left: 0, bottom: 0, right: 0 },
    absoluteFill: { position: 'absolute', top: 0, left: 0, bottom: 0, right: 0 },
    hairlineWidth: 1,
  },
  Appearance: {
    getColorScheme: jest.fn(() => 'light'),
    addChangeListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  Text: 'Text',
  View: 'View',
  ScrollView: 'ScrollView',
  TextInput: 'TextInput',
  TouchableOpacity: ({ disabled, onPress, children, ...props }) => {
    const React = require('react');
    return React.createElement('TouchableOpacity', {
      ...props,
      disabled,
      onPress,
      onStartShouldSetResponder: () => !disabled,
    }, children);
  },
  TouchableHighlight: 'TouchableHighlight',
  TouchableWithoutFeedback: 'TouchableWithoutFeedback',
  FlatList: (props) => {
    const React = require('react');
    const { data, renderItem, keyExtractor, ...rest } = props;
    if (!data || !renderItem) return React.createElement('FlatList', rest);
    return React.createElement(
      'FlatList',
      rest,
      ...data.map((item, index) => {
        const key = keyExtractor ? keyExtractor(item, index) : String(index);
        const rendered = renderItem({ item, index });
        return rendered ? React.cloneElement(rendered, { key }) : null;
      })
    );
  },
  SectionList: 'SectionList',
  Image: 'Image',
  Modal: ({ children, visible, ...props }) => {
    const React = require('react');
    if (!visible) return null;
    return React.createElement('Modal', props, children);
  },
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  Switch: (props) => {
    const React = require('react');
    return React.createElement('Switch', { ...props, accessibilityRole: 'switch', accessible: true });
  },
  ActivityIndicator: 'ActivityIndicator',
  StatusBar: 'StatusBar',
  Alert: {
    alert: jest.fn(),
  },
  Animated: {
    Value: jest.fn().mockImplementation(function(val) { this._value = val; }),
    timing: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    loop: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    sequence: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    delay: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    parallel: jest.fn(() => ({ start: jest.fn(), stop: jest.fn() })),
    View: 'Animated.View',
    Text: 'Animated.Text',
    Image: 'Animated.Image',
  },
  Keyboard: {
    dismiss: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    removeListener: jest.fn(),
  },
  Linking: {
    openURL: jest.fn(),
    canOpenURL: jest.fn(() => Promise.resolve(true)),
  },
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  AsyncStorage: {
    getItem: jest.fn(() => Promise.resolve(null)),
    setItem: jest.fn(() => Promise.resolve()),
    removeItem: jest.fn(() => Promise.resolve()),
    clear: jest.fn(() => Promise.resolve()),
  },
}));

// Mock Firebase modules
jest.mock('@firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
}));

jest.mock('@firebase/auth', () => ({
  getAuth: jest.fn(() => ({
    currentUser: null,
    onAuthStateChanged: jest.fn(() => jest.fn()),
    signInWithEmailAndPassword: jest.fn(),
    createUserWithEmailAndPassword: jest.fn(),
    signOut: jest.fn(),
  })),
  connectAuthEmulator: jest.fn(),
}));

// Mock Firebase Firestore
const MockTimestamp = function(seconds, nanoseconds) {
  this.seconds = seconds || 1234567890;
  this.nanoseconds = nanoseconds || 0;
  this.toDate = () => new Date((seconds || 1234567890) * 1000);
  this.toMillis = () => (seconds || 1234567890) * 1000;
  this.isEqual = jest.fn();
  this.valueOf = () => seconds || 1234567890;
};

// Make instanceof work
MockTimestamp.prototype = Object.create(Object.prototype);
MockTimestamp.prototype.constructor = MockTimestamp;

jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn(() => ({
    doc: jest.fn(() => ({
      get: jest.fn(() => Promise.resolve({ exists: false, data: () => null })),
      set: jest.fn(() => Promise.resolve()),
      update: jest.fn(() => Promise.resolve()),
      delete: jest.fn(() => Promise.resolve()),
    })),
    where: jest.fn(() => ({
      get: jest.fn(() => Promise.resolve({ docs: [] })),
    })),
    orderBy: jest.fn(() => ({
      get: jest.fn(() => Promise.resolve({ docs: [] })),
    })),
    limit: jest.fn(() => ({
      get: jest.fn(() => Promise.resolve({ docs: [] })),
    })),
  })),
  doc: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ exists: false, data: () => null })),
    set: jest.fn(() => Promise.resolve()),
    update: jest.fn(() => Promise.resolve()),
    delete: jest.fn(() => Promise.resolve()),
  })),
  addDoc: jest.fn(() => Promise.resolve({ id: 'mock-id' })),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  getDoc: jest.fn(() => Promise.resolve({ exists: false, data: () => null })),
  getDocs: jest.fn(() => Promise.resolve({ docs: [] })),
  query: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ docs: [] })),
  })),
  where: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ docs: [] })),
  })),
  orderBy: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ docs: [] })),
  })),
  limit: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ docs: [] })),
  })),
  startAfter: jest.fn(() => ({
    get: jest.fn(() => Promise.resolve({ docs: [] })),
  })),
  onSnapshot: jest.fn(() => jest.fn()),
  serverTimestamp: jest.fn(() => ({ _type: 'serverTimestamp' })),
  Timestamp: MockTimestamp,
  runTransaction: jest.fn((fn) => fn()),
  increment: jest.fn(() => ({ _type: 'increment', amount: 1 })),
}));

jest.mock('@firebase/storage', () => ({
  getStorage: jest.fn(() => ({})),
  ref: jest.fn(() => ({
    put: jest.fn(() => Promise.resolve({ ref: { getDownloadURL: () => Promise.resolve('mock-url') } })),
    getDownloadURL: jest.fn(() => Promise.resolve('mock-url')),
    delete: jest.fn(() => Promise.resolve()),
  })),
  uploadBytes: jest.fn(() => Promise.resolve({ ref: { getDownloadURL: () => Promise.resolve('mock-url') } })),
  getDownloadURL: jest.fn(() => Promise.resolve('mock-url')),
  deleteObject: jest.fn(() => Promise.resolve()),
  connectStorageEmulator: jest.fn(),
}));

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock Expo Router
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: () => ({}),
  usePathname: () => '/',
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
  Link: 'Link',
  Stack: 'Stack',
  Tabs: 'Tabs',
}));

// Mock Expo Notifications
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getExpoPushTokenAsync: jest.fn(() => Promise.resolve({ data: 'ExponentPushToken[test]' })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('notification-id')),
  setNotificationHandler: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// Mock Expo Location
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(() =>
    Promise.resolve({ coords: { latitude: -23.55, longitude: -46.63 } })
  ),
  watchPositionAsync: jest.fn(() => Promise.resolve({ remove: jest.fn() })),
}));

// Mock Expo Image Picker
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  launchImageLibraryAsync: jest.fn(() => Promise.resolve({ canceled: false, assets: [{ uri: 'mock-uri' }] })),
  launchCameraAsync: jest.fn(() => Promise.resolve({ canceled: false, assets: [{ uri: 'mock-uri' }] })),
}));

// Mock Expo File System
jest.mock('expo-file-system', () => ({
  documentDirectory: 'file:///',
  cacheDirectory: 'file:///',
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: true, isDirectory: false, size: 0 })),
  readAsStringAsync: jest.fn(() => Promise.resolve('mock-content')),
  writeAsStringAsync: jest.fn(() => Promise.resolve()),
  deleteAsync: jest.fn(() => Promise.resolve()),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
}));

// Mock NativeWind
jest.mock('nativewind', () => ({
  styled: (component) => component,
}));

// Mock Sentry
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  captureException: jest.fn(),
  captureMessage: jest.fn(),
  setUser: jest.fn(),
  setTag: jest.fn(),
}));

// Mock react-native-reanimated
jest.mock('react-native-reanimated', () => {
  const Reanimated = require('react-native-reanimated/mock');
  return Reanimated;
});

// Mock react-native-maps
jest.mock('react-native-maps', () => ({
  MapView: 'MapView',
  Marker: 'Marker',
  PROVIDER_GOOGLE: 'google',
}));


// Mock zustand
jest.mock('zustand', () => ({
  create: jest.fn((fn) => {
    const store = fn(
      (partial) => {
        Object.assign(store, typeof partial === 'function' ? partial(store) : partial);
      },
      () => store
    );
    const hook = (selector) => selector ? selector(store) : store;
    hook.setState = (partial) => {
      Object.assign(store, typeof partial === 'function' ? partial(store) : partial);
    };
    hook.getState = () => store;
    hook.subscribe = jest.fn();
    return hook;
  }),
  createStore: jest.fn(() => ({})),
}));

// Mock Expo Crypto
let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => `${String(mockUuidCounter++).padStart(8, '0')}-1234-1234-1234-000000000000`),
  digestStringAsync: jest.fn(() => Promise.resolve('mock-hash')),
  getRandomBytesAsync: jest.fn(() => Promise.resolve(new Uint8Array(32))),
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  format: jest.fn(() => '2023-01-01'),
  parseISO: jest.fn(() => new Date()),
  isAfter: jest.fn(() => false),
  isBefore: jest.fn(() => false),
  addDays: jest.fn(() => new Date()),
  subDays: jest.fn(() => new Date()),
  startOfDay: jest.fn(() => new Date(2020, 0, 1)),
  addHours: jest.fn(() => new Date()),
}));

// Mock @react-native-community/datetimepicker
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const MockDateTimePicker = (props) => {
    return React.createElement('DateTimePicker', {
      testID: props.testID,
      value: props.value,
    });
  };
  MockDateTimePicker.displayName = 'DateTimePicker';
  return {
    __esModule: true,
    default: MockDateTimePicker,
  };
});

// Mock crypto
const crypto = require('crypto');
Object.defineProperty(global.self, 'crypto', {
  value: {
    getRandomValues: (arr) => crypto.randomBytes(arr.length),
  },
});

// Mock Expo Image Picker
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  launchImageLibraryAsync: jest.fn(() =>
    Promise.resolve({ canceled: false, assets: [{ uri: 'file://test.jpg', width: 400, height: 400 }] })
  ),
}));

// Mock expo-location
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  getLastKnownPositionAsync: jest.fn(() => Promise.resolve(null)),
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: "granted" })),
  getCurrentPositionAsync: jest.fn(() =>
    Promise.resolve({ coords: { latitude: -23.55, longitude: -46.63 } })
  ),
}));

// Mock expo-image-picker
jest.mock("expo-image-picker", () => ({
  MediaTypeOptions: { Images: "Images", Videos: "Videos", All: "All" },
  UIImagePickerControllerQualityType: { Medium: 1 },
  requestMediaLibraryPermissionsAsync: jest.fn(() => Promise.resolve({ status: "granted" })),
  launchImageLibraryAsync: jest.fn(() =>
    Promise.resolve({ canceled: false, assets: [{ uri: "file://test.jpg", width: 400, height: 400 }] })
  ),
}));

// Mock @react-native-async-storage/async-storage
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// Mock @react-native-firebase modules
jest.mock("@react-native-firebase/app-check", () => ({
  default: jest.fn(() => ({
    getToken: jest.fn(() => Promise.resolve("mock-token")),
    initializeAppCheck: jest.fn(),
  })),
}));

// Mock Firebase (prevents actual network calls in unit tests)
jest.mock("./src/services/firebase/config", () => ({
  auth: {
    currentUser: null,
    onAuthStateChanged: jest.fn(),
  },
  db: {},
  storage: {},
  default: {},
}));

// Mock all Firebase modules to prevent Expo import issues
jest.mock("firebase/app", () => ({
  initializeApp: jest.fn(),
  getApps: jest.fn(() => []),
  getApp: jest.fn(),
}));

jest.mock("firebase/firestore", () => ({
  getFirestore: jest.fn(),
  initializeFirestore: jest.fn(),
  memoryLocalCache: jest.fn(),
  connectFirestoreEmulator: jest.fn(),
  doc: jest.fn(),
  setDoc: jest.fn(),
  getDoc: jest.fn(),
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  limit: jest.fn(),
  startAfter: jest.fn(),
  onSnapshot: jest.fn(),
  serverTimestamp: jest.fn(() => ({ _type: "serverTimestamp" })),
}));

jest.mock("firebase/storage", () => ({
  getStorage: jest.fn(),
  ref: jest.fn(),
  uploadBytes: jest.fn(),
  getDownloadURL: jest.fn(),
}));

jest.mock("firebase/functions", () => ({
  getFunctions: jest.fn(),
  httpsCallable: jest.fn(),
}));

jest.mock("@firebase/auth", () => ({
  initializeAuth: jest.fn(),
  getAuth: jest.fn(),
  getReactNativePersistence: jest.fn(),
  connectAuthEmulator: jest.fn(),
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  updateProfile: jest.fn(),
  onAuthStateChanged: jest.fn(),
  deleteUser: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  EmailAuthProvider: {
    credential: jest.fn(),
  },
}));

jest.mock("firebase/app-check", () => ({
  initializeAppCheck: jest.fn(),
  CustomProvider: jest.fn(),
}));

// expo-localization's native module is not available under Jest. Tests that
// care about the device locale override this with their own jest.mock.
jest.mock("expo-localization", () => ({
  getLocales: () => [{ languageCode: "en", languageTag: "en-GB", currencyCode: "EUR", regionCode: "GB" }],
}));

// Icon fonts and expo-font need native modules; render icons as plain Text in tests.
jest.mock("@expo/vector-icons/Feather", () => {
  const React = require("react");
  const { Text } = require("react-native");
  const Feather = ({ name }) => React.createElement(Text, null, name);
  return { __esModule: true, default: Feather };
});
jest.mock("expo-font", () => ({ useFonts: () => [true, null], loadAsync: jest.fn() }));

// Initialise i18n (English) so screens render real strings instead of keys.
require("./src/config/i18n");

// Mock expo-image: render as a plain React Native Image in tests
jest.mock("expo-image", () => {
  const React = require("react");
  const { Image: RNImage } = require("react-native");
  const Image = React.forwardRef(({ contentFit, cachePolicy, transition, recyclingKey, ...props }, ref) =>
    React.createElement(RNImage, { ...props, ref, resizeMode: contentFit })
  );
  Image.displayName = "ExpoImage";
  return { Image };
});

// Mock expo-image-manipulator: return the input unchanged
jest.mock("expo-image-manipulator", () => {
  const ref = (uri) => ({
    width: 4000,
    height: 3000,
    saveAsync: jest.fn(() => Promise.resolve({ uri: `${uri}#compressed`, width: 1600, height: 1200 })),
  });
  const context = (uri) => ({
    resize: jest.fn(() => context(uri)),
    renderAsync: jest.fn(() => Promise.resolve(ref(uri))),
  });
  return {
    ImageManipulator: { manipulate: jest.fn((src) => context(typeof src === "string" ? src : "file://ref")) },
    SaveFormat: { JPEG: "jpeg", PNG: "png" },
  };
});
