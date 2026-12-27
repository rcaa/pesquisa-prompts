/// <reference types="cypress" />

describe("Notifications", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/comments/*").as("postComment");
    cy.route("POST", "/likes/*").as("postLike");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;
      return cy.loginByXstate(ctx.user.username);
    });
  });

  it("renders the notifications badge with count and list of notifications", function () {
    cy.wait("@getNotifications").then((xhr: any) => {
      const notifications = xhr.response.body.results;

      if (notifications.length > 0) {
        cy.getBySel("nav-top-notifications-count").should("contain", notifications.length);
      }
    });

    cy.getBySel("nav-top-notifications-link").click();
    cy.location("pathname").should("equal", "/notifications");

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length.greaterThan", 0);
  });

  it("allows a user to dismiss a notification", function () {
    cy.wait("@getNotifications").then((xhr: any) => {
      const notifications = xhr.response.body.results;
      const firstNotification = notifications[0];

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      cy.getBySel(`notification-mark-read-${firstNotification.id}`).click();
      cy.wait("@updateNotification").its("status").should("equal", 204);

      cy.getBySel(`notification-list-item-${firstNotification.id}`).should("not.exist");
    });
  });

  it("renders an empty notifications list when all notifications are dismissed", function () {
    cy.wait("@getNotifications").then((xhr: any) => {
      const notifications = xhr.response.body.results;

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");

      notifications.forEach((notification: any) => {
        cy.getBySel(`notification-mark-read-${notification.id}`).click();
        cy.wait("@updateNotification").its("status").should("equal", 204);
      });

      cy.getBySel("empty-list-header").should("be.visible");
      cy.getBySel("empty-list-header").should("contain", "No Notifications");
      cy.getBySel("notifications-list").should("not.exist");
    });
  });

  it("renders a notification when another user likes a transaction", function () {
    cy.database("find", "transactions", { senderId: ctx.user.id }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((otherUser: any) => {
        cy.logoutByXstate();
        cy.loginByXstate(otherUser.username);

        cy.visit(`/transaction/${transaction.id}`);
        cy.getBySelLike("like-button").click({ force: true });
        cy.wait("@postLike");

        cy.logoutByXstate();
        cy.loginByXstate(ctx.user.username);

        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");
        cy.wait("@getNotifications");

        cy.getBySel("notifications-list").should(
          "contain",
          `${otherUser.firstName} ${otherUser.lastName} liked a transaction.`
        );
      });
    });
  });

  it("renders a notification when another user comments on a transaction", function () {
    cy.database("find", "transactions", { senderId: ctx.user.id }).then((transaction: any) => {
      cy.database("find", "users", { id: transaction.receiverId }).then((otherUser: any) => {
        cy.logoutByXstate();
        cy.loginByXstate(otherUser.username);

        cy.visit(`/transaction/${transaction.id}`);
        cy.getBySelLike("transaction-comment-input").type("Great payment!{enter}");
        cy.wait("@postComment");

        cy.logoutByXstate();
        cy.loginByXstate(ctx.user.username);

        cy.getBySel("nav-top-notifications-link").click();
        cy.location("pathname").should("equal", "/notifications");
        cy.wait("@getNotifications");

        cy.getBySel("notifications-list").should(
          "contain",
          `${otherUser.firstName} ${otherUser.lastName} commented on a transaction.`
        );
      });
    });
  });

  it("renders a notification when another user requests payment", function () {
    cy.database("filter", "users").then((users: any[]) => {
      const otherUser = users.find((user: any) => user.id !== ctx.user.id);

      cy.logoutByXstate();
      cy.loginByXstate(otherUser.username);

      cy.getBySel("nav-top-new-transaction").click();
      cy.location("pathname").should("equal", "/transaction/new");

      cy.getBySel(`user-list-item-${ctx.user.id}`).click();

      cy.getBySel("transaction-create-amount-input").type("30");
      cy.getBySel("transaction-create-description-input").type("Dinner reimbursement");
      cy.getBySel("transaction-create-submit-request").click();
      cy.wait("@createTransaction");

      cy.logoutByXstate();
      cy.loginByXstate(ctx.user.username);

      cy.getBySel("nav-top-notifications-link").click();
      cy.location("pathname").should("equal", "/notifications");
      cy.wait("@getNotifications");

      cy.getBySel("notifications-list").should(
        "contain",
        `${otherUser.firstName} ${otherUser.lastName} requested payment.`
      );
    });
  });
});
