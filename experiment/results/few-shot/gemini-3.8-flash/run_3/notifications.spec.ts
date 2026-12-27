/// <reference types="cypress" />

describe("Notifications", () => {
  const ctx: any = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications*").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("POST", "/likes/*").as("postLike");

    cy.database("filter", "users").then((users: any[]) => {
      ctx.userA = users[0];
      ctx.userB = users[1];
      ctx.userC = users[2];
    });
  });

  it("renders the notifications badge showing the count of unread notifications", () => {
    cy.loginByXstate(ctx.userA.username);
    cy.wait("@getNotifications").then((xhr: any) => {
      const notifications = xhr.response.body.results;
      if (notifications.length > 0) {
        cy.getBySel("nav-top-notifications-count")
          .should("be.visible")
          .and("contain", notifications.length.toString());
      }
    });
  });

  it("renders the notifications list and displays notification items", () => {
    cy.loginByXstate(ctx.userA.username);
    cy.wait("@getNotifications").then((xhr: any) => {
      const notifications = xhr.response.body.results;

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      if (notifications.length > 0) {
        cy.getBySel("notifications-list").should("be.visible");
        cy.getBySelLike("notification-list-item").should(
          "have.length",
          notifications.length
        );
      } else {
        cy.getBySel("empty-list-header").should("contain", "No Notifications");
      }
    });
  });

  it("dismisses a notification and updates the notifications list", () => {
    cy.loginByXstate(ctx.userA.username);
    cy.wait("@getNotifications").then((xhr: any) => {
      const initialCount = xhr.response.body.results.length;

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      if (initialCount > 0) {
        cy.getBySelLike("notification-mark-read").first().click();
        cy.wait("@updateNotification").its("status").should("equal", 204);

        if (initialCount > 1) {
          cy.getBySelLike("notification-list-item").should(
            "have.length",
            initialCount - 1
          );
        } else {
          cy.getBySel("empty-list-header").should("contain", "No Notifications");
        }
      }
    });
  });

  it("renders an empty list state when there are no unread notifications", () => {
    cy.route("GET", "/notifications", { results: [] }).as("getEmptyNotifications");

    cy.loginByXstate(ctx.userA.username);
    cy.wait("@getEmptyNotifications");

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain", "No Notifications");
  });

  it("creates a notification when another user likes a transaction", () => {
    cy.database("find", "transactions", { senderId: ctx.userA.id }).then(
      (transaction: any) => {
        cy.loginByXstate(ctx.userB.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySelLike("like-button").click();
        cy.wait("@postLike").its("status").should("equal", 200);

        cy.switchUser(ctx.userA.username);
        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");

        cy.getBySelLike("notification-list-item")
          .first()
          .should(
            "contain",
            `${ctx.userB.firstName} ${ctx.userB.lastName} liked a transaction.`
          );
      }
    );
  });

  it("creates a notification when another user comments on a transaction", () => {
    cy.database("find", "transactions", { senderId: ctx.userA.id }).then(
      (transaction: any) => {
        cy.loginByXstate(ctx.userB.username);
        cy.visit(`/transaction/${transaction.id}`);

        cy.getBySelLike("transaction-comment-input").type(
          "Great payment! Thanks.{enter}"
        );
        cy.wait("@postComment").its("status").should("equal", 200);

        cy.switchUser(ctx.userA.username);
        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");

        cy.getBySelLike("notification-list-item")
          .first()
          .should(
            "contain",
            `${ctx.userB.firstName} ${ctx.userB.lastName} commented on a transaction.`
          );
      }
    );
  });

  it("creates a notification when another user sends a payment", () => {
    cy.loginByXstate(ctx.userB.username);
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.userA.firstName);
    cy.getBySelLike("user-list-item")
      .contains(ctx.userA.firstName)
      .click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Dinner last night");
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.switchUser(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .should(
        "contain",
        `${ctx.userB.firstName} ${ctx.userB.lastName} received payment.`
      );
  });

  it("creates a notification when another user requests payment", () => {
    cy.loginByXstate(ctx.userB.username);
    cy.getBySel("nav-top-new-transaction").click();

    cy.getBySel("user-list-search-input").type(ctx.userA.firstName);
    cy.getBySelLike("user-list-item")
      .contains(ctx.userA.firstName)
      .click({ force: true });

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Concert tickets");
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    cy.switchUser(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySelLike("notification-list-item")
      .first()
      .should(
        "contain",
        `${ctx.userB.firstName} ${ctx.userB.lastName} requested payment.`
      );
  });
});
