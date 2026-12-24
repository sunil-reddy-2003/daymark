import { TextStyle } from "react-native";

/**
 * One source of truth for the texts that travel between the card and the detail screen.
 * Plain numbers on purpose: class names like p-4 or h-10 do not always equal 16 or 40
 * on the phone, which is why the two copies did not line up.
 */
export const CARD_TITLE: TextStyle = {
  fontSize: 12, lineHeight: 16, fontWeight: "800", letterSpacing: -0.23, color: "#121212",
};
export const CARD_NUMBER: TextStyle = {
  fontSize: 26, lineHeight: 32, fontWeight: "800", letterSpacing: -0.65, color: "#121212",
};
export const CARD_SUBTITLE: TextStyle = {
  fontSize: 11, lineHeight: 14, fontWeight: "500", color: "#50605a",
};
export const DETAIL_TITLE: TextStyle = {
  fontSize: 21, lineHeight: 26, fontWeight: "800", letterSpacing: -0.4, color: "#121212",
};
export const DETAIL_NUMBER: TextStyle = {
  fontSize: 36, lineHeight: 40, fontWeight: "800", letterSpacing: -0.9, color: "#121212",
};

/** Card inner edge = 1 border + 16 padding */
export const CARD_INSET = 17;
/** Width of the right aligned subtitle on the full width (Diary) card */
export const WIDE_SUBTITLE_WIDTH = 130;