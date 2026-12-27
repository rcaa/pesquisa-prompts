/// <reference types="cypress" />

describe("Notifications", () => {
  const ctx: Record<string, any> = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      ctx.userA = user;
    });

    cy.database("find", "users", { username: "Devon_Becker" }).then((user: any) => {
      ctx.userB = user;
    });
  });

  it("renders the list of unread notifications and badge count", () => {
    cy.database("filter", "notifications", { userId: ctx.userA.id, isRead: false }).then(
      (notifications: any[]) => {
        ctx.notifications = notifications;
      }
    );

    cy.loginByXstate(ctx.userA.username);

    cy.getBySel("nav-top-notifications-count").should("contain", ctx.notifications.length);

    cy.getBySel("nav-top-notifications-link").click();

    cy.location("pathname").should("equal", "/notifications");
    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length", ctx.notifications.length);
  });

  it("allows a user to dismiss a notification", () => {
    cy.database("filter", "notifications", { userId: ctx.userA.id, isRead: false }).then(
      (notifications: any[]) => {
        ctx.notifications = notifications;
      }
    );

    cy.loginByXstate(ctx.userA.username);

    cy.getBySel("nav-top-notifications-link").click();

    const targetNotification = ctx.notifications[0];

    cy.getBySel(`notification-mark-read-${targetNotification.id}`).click();

    cy.getBySel(`notification-list-item-${targetNotification.id}`).should("not.exist");

    const expectedCount = ctx.notifications.length - 1;
    if (expectedCount > 0) {
      cy.getBySel("nav-top-notifications-count").should("contain", expectedCount);
    }
  });

  it("renders an empty state when all notifications are dismissed", () => {
    cy.database("filter", "notifications", { userId: ctx.userA.id, isRead: false }).then(
      (notifications: any[]) => {
        ctx.notifications = notifications;
      }
    );

    cy.loginByXstate(ctx.userA.username);
    cy.getBySel("nav-top-notifications-link").click();

    ctx.notifications.forEach((notification: any) => {
      cy.getBySel(`notification-mark-read-${notification.id}`).click();
    });

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header").should("be.visible");
  });

  it("receives a notification when another user likes a transaction", () => {
    cy.database("find", "transactions", { senderId: ctx.userB.id }).then((transaction: any) => {
      ctx.transaction = transaction;
    });

    cy.loginByXstate(ctx.userA.username);

    // User A likes User B's transaction
    cy.request("POST", `${Cypress.env("apiUrl")}/likes/${ctx.transaction.id}`, {
      transactionId: ctx.transaction.id,
    });

    // Switch to User B to verify notification
    cy.switchUser(ctx.userB.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .should("be.visible")
      .and("contain", `${ctx.userA.firstName} ${ctx.userA.lastName} liked a transaction.`);
  });

  it("receives a notification when another user comments on a transaction", () => {
    cy.database("find", "transactions", { senderId: ctx.userB.id }).then((transaction: any) => {
      ctx.transaction = transaction;
    });

    cy.loginByXstate(ctx.userA.username);

    // User A comments on User B's transaction
    cy.request("POST", `${Cypress.env("apiUrl")}/comments/${ctx.transaction.id}`, {
      content: "Great transaction!",
    });

    // Switch to User B to verify notification
    cy.switchUser(ctx.userB.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list")
      .should("be.visible")
      .and("contain", `${ctx.userA.firstName} ${ctx.userA.lastName} commented on a transaction.`);
  });
});
