describe("Notifications", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should display unread notifications badge count and notifications list", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const user = users[0];
      cy.database("filter", "notifications", { userId: user.id, isRead: false }).then(
        (unreadNotifications: any) => {
          cy.loginByXstate(user.username);

          if (unreadNotifications.length > 0) {
            cy.getBySel("nav-top-notifications-count").should(
              "contain",
              unreadNotifications.length
            );
          }

          cy.getBySel("nav-top-notifications-link").click();
          cy.location("pathname").should("equal", "/notifications");

          if (unreadNotifications.length > 0) {
            cy.getBySel("notifications-list").should("be.visible");
            cy.getBySelLike("notification-list-item").should(
              "have.length",
              unreadNotifications.length
            );
          } else {
            cy.getBySel("empty-list").should("be.visible");
          }
        }
      );
    });
  });

  it("should allow a user to dismiss a notification", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const user = users[0];
      cy.loginByXstate(user.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      cy.getBySelLike("notification-list-item")
        .its("length")
        .then((initialCount) => {
          cy.getBySelLike("notification-mark-read").first().click();

          if (initialCount - 1 > 0) {
            cy.getBySelLike("notification-list-item").should(
              "have.length",
              initialCount - 1
            );
            cy.getBySel("nav-top-notifications-count").should(
              "contain",
              initialCount - 1
            );
          } else {
            cy.getBySel("notifications-list").should("not.exist");
            cy.getBySel("empty-list").should("be.visible");
          }
        });
    });
  });

  it("should generate a notification when another user likes a transaction", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const userA = users[0];
      const userB = users[1];

      cy.loginByXstate(userA.username);
      cy.getBySelLike("transaction-item").first().within(() => {
        cy.getBySelLike("like-button").click();
      });

      cy.switchUser(userB.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");
      cy.getBySelLike("notification-list-item").should(
        "contain",
        "liked a transaction"
      );
    });
  });

  it("should generate a notification when another user comments on a transaction", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const userA = users[0];
      const userB = users[1];

      cy.loginByXstate(userA.username);
      cy.getBySelLike("transaction-item").first().within(() => {
        cy.getBySelLike("comment-input").type("Awesome transaction!{enter}");
      });

      cy.switchUser(userB.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");
      cy.getBySelLike("notification-list-item").should(
        "contain",
        "commented on a transaction"
      );
    });
  });

  it("should generate a notification when another user requests payment", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const userA = users[0];
      const userB = users[1];

      cy.loginByXstate(userA.username);
      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.firstName);
      cy.getBySelLike("user-option").first().click();

      cy.getBySel("transaction-create-amount-input").type("45");
      cy.getBySel("transaction-create-description-input").type("Dinner bill share");
      cy.getBySel("transaction-create-submit-request").click();
      cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

      cy.switchUser(userB.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");
      cy.getBySelLike("notification-list-item").should(
        "contain",
        "requested payment"
      );
    });
  });

  it("should generate a notification when another user sends payment", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const userA = users[0];
      const userB = users[1];

      cy.loginByXstate(userA.username);
      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.firstName);
      cy.getBySelLike("user-option").first().click();

      cy.getBySel("transaction-create-amount-input").type("60");
      cy.getBySel("transaction-create-description-input").type("Concert ticket payment");
      cy.getBySel("transaction-create-submit-payment").click();
      cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

      cy.switchUser(userB.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");
      cy.getBySelLike("notification-list-item").should(
        "contain",
        "received payment"
      );
    });
  });

  it("should display empty notifications state when all notifications are dismissed", () => {
    cy.database("filter", "users", {}).then((users: any) => {
      const user = users[0];
      cy.loginByXstate(user.username);
      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      const dismissAllNotifications = () => {
        cy.get("body").then(($body) => {
          if ($body.find("[data-test^=notification-mark-read]").length > 0) {
            cy.getBySelLike("notification-mark-read").first().click();
            dismissAllNotifications();
          }
        });
      };

      dismissAllNotifications();

      cy.getBySel("notifications-list").should("not.exist");
      cy.getBySel("empty-list").should("be.visible");
    });
  });
});
