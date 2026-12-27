import { isMobile } from "../../support/utils";

describe("Notifications", function () {
  beforeEach(function () {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("POST", "/likes").as("createLike");
    cy.route("POST", "/comments").as("createComment");
  });

  it("renders notifications and updates badge count", function () {
    cy.loginByName("Tdeals");
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-count")
      .invoke("text")
      .then((badgeText) => {
        const initialCount = parseInt(badgeText.trim(), 10) || 0;
        expect(initialCount).to.be.greaterThan(0);

        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");

        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item-").should(
          "have.length",
          initialCount
        );

        // Dismiss the first notification
        cy.getBySelLike("notification-mark-read-")
          .first()
          .click();

        cy.wait("@updateNotification");

        // Verify badge count decreases
        cy.getBySel("nav-top-notifications-count")
          .invoke("text")
          .then((newBadgeText) => {
            const newCount = parseInt(newBadgeText.trim(), 10) || 0;
            expect(newCount).to.equal(initialCount - 1);
          });
      });
  });

  it("receives a notification when another user likes a transaction", function () {
    // 1. Seed or log in as a user who has transactions (e.g. Heath Abbot)
    cy.database("find", "users", { username: "Heath Abbott" }).then((user: any) => {
      cy.loginByXstate(user.username);
    });

    // Go to personal or public feed to find a transaction
    cy.visit("/");
    cy.getBySelLike("transaction-item").first().as("firstTransaction");

    // Get the transaction id or click like on it
    cy.get("@firstTransaction").within(() => {
      cy.getBySelLike("like-button").click();
    });
    cy.wait("@createLike");

    // Switch user to someone else or perform action as another user to trigger notification for Heath Abbot
    // Let's log in as Arlo Toey (or another user) and like Heath's transaction, or vice versa.
    cy.switchUser("Tdeals");

    // Find Heath's transaction in public feed and like/comment on it
    cy.getBySel("nav-public-tab").click();
    cy.getBySelLike("transaction-item")
      .filter(":contains('Heath Abbott')")
      .first()
      .within(() => {
        cy.getBySelLike("like-button").click();
      });
    cy.wait("@createLike");

    // Switch back to Heath Abbott to check notifications
    cy.switchUser("Heath Abbott");
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySel("notifications-list").should("contain", "liked a transaction");
  });

  it("shows empty state when there are no unread notifications", function () {
    // Login as a user with no notifications or clear/dismiss all
    cy.loginByName("Arely Kautzer");
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    // If notifications exist, dismiss all of them
    cy.body().then(($body) => {
      if ($body.find("[data-test^=notification-mark-read-]").length > 0) {
        cy.getBySelLike("notification-mark-read-").each(($el) => {
          cy.wrap($el).click();
          cy.wait("@updateNotification");
        });
      }
    });

    cy.getBySel("empty-list-Header").should("contain", "No Notifications");
  });
});
