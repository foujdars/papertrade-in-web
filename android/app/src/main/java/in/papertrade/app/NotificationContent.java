package in.papertrade.app;

/** Automatic-alert rules shared by native delivery paths. */
public final class NotificationContent {
  private NotificationContent() {}
  public static boolean automaticEmaAllowed(String id, boolean ema21, boolean ema5) {
    return !(id.startsWith("ema21-") && !ema21) && !(id.startsWith("ema5-") && !ema5);
  }
}
