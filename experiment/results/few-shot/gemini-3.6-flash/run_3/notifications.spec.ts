/// <reference types="cypress" />

describe("Notifications", () => {
  let userA: any;
  let userB: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("POST", "/likes/*").as("postLike");
    cy.route("POST", "/comments/*").as("postComment");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user) => {
      userA = user;
    });
    cy.database("find", "users", { username: "Heath93" }).then((user) => {
      userB = user;
    });
  });

  it("renders the list of unread notifications for a logged-in user", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.location("pathname").should("equal", "/notifications");
    cy.wait("@getNotifications").its("status").should("equal", 200);

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.at.least", 1);
  });

  it("allows a user to dismiss a notification", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySel("notifications-list").should("be.visible");

    cy.getBySelLike("notification-list-item").then(($items) => {
      const initialCount = $items.length;

      cy.getBySelLike("notification-mark-read").first().click();
      cy.wait("@updateNotification").its("status").should("equal", 204);

      if (initialCount === 1) {
        cy.getBySel("empty-list").should("be.visible");
      } else {
        cy.getBySelLike("notification-list-item").should(
          "have.length",
          initialCount - 1
        );
      }
    });
  });

  it("receives a notification when another user likes a transaction", () => {
    cy.loginByXstate(userA.username);

    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.getBySel("transaction-like-button").click();
    cy.wait("@postLike").its("status").should("equal", 200);

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySel("notifications-list")
      .should("be.visible")
      .and("contain", `${userA.firstName} ${userA.lastName} liked a transaction.`);
  });

  it("receives a notification when another user comments on a transaction", () => {
    cy.loginByXstate(userA.username);

    cy.getBySelLike("transaction-item").first().click({ force: true });
    cy.getBySel("transaction-comment-input").type("Great transaction!{enter}");
    cy.wait("@postComment").its("status").should("equal", 200);

    cy.switchUser(userB.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySel("notifications-list")
      .should("be.visible")
      .and("contain", `${userA.firstName} ${userA.lastName} commented on a transaction.`);
  });

  it("renders empty list view when all notifications are dismissed", () => {
    cy.loginByXstate(userA.username);

    cy.getBySel("nav-top-notifications-link").click();
    cy.wait("@getNotifications");

    cy.getBySelLike("notification-mark-read").each(($button) => {
      cy.wrap($button).click({ force: true });
      cy.wait("@updateNotification").its("status").should("equal", 204);
    });

    cy.getBySel("empty-list").should("be.visible");
    cy.getBySel("notifications-list").should("not.exist");
  });
});
