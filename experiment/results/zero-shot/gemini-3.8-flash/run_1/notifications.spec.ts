import { User, Transaction } from "../../../src/models";

describe("Notifications", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications").as("notifications");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/comments/*").as("postComment");

    cy.database("filter", "users").then((users: User[]) => {
      ctx.userA = users[0];
      ctx.userB = users[1];
      ctx.userC = users[2];
    });
  });

  it("renders not notifications for a user", function () {
    cy.loginByXstate(ctx.userC.username);

    cy.wait("@notifications");

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header").should("contain", "No Notifications");
  });

  it("renders the list of notifications", function () {
    cy.loginByXstate(ctx.userA.username);

    cy.wait("@notifications");

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length", 9);
  });

  it("allows a user to dismiss a notification", function () {
    cy.loginByXstate(ctx.userA.username);

    cy.wait("@notifications");

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySelLike("notification-mark-read").first().click();

    cy.wait("@updateNotification");

    cy.getBySelLike("notification-list-item").should("have.length", 8);
  });

  it("comments on a transaction triggers notification for transaction receiver", function () {
    cy.loginByXstate(ctx.userA.username);

    cy.database("find", "transactions", { senderId: ctx.userB.id }).then(
      (transaction: Transaction) => {
        cy.visit(`/transaction/${transaction.id}`);
      }
    );

    cy.getBySel("comment-input").type("Thank you!{enter}");

    cy.wait("@postComment");

    cy.switchUser(ctx.userB.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySelLike("notification-list-item")
      .first()
      .should("contain", `${ctx.userA.firstName} ${ctx.userA.lastName} commented on a transaction.`);
  });

  it("likes a transaction triggers notification for transaction receiver", function () {
    cy.loginByXstate(ctx.userA.username);

    cy.database("find", "transactions", { senderId: ctx.userB.id }).then(
      (transaction: Transaction) => {
        cy.visit(`/transaction/${transaction.id}`);
      }
    );

    cy.getBySelLike("like-button").click();

    cy.switchUser(ctx.userB.username);

    cy.getBySel("nav-top-notifications-link").click();

    cy.getBySelLike("notification-list-item")
      .first()
      .should("contain", `${ctx.userA.firstName} ${ctx.userA.lastName} liked a transaction.`);
  });
});
