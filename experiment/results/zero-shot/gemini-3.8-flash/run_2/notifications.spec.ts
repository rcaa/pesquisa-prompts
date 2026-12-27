import { isMobile } from "../../support/utils";

describe("Notifications", function () {
  let user: any;

  const navigateToNotifications = () => {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-notifications").click();
    } else {
      cy.getBySel("nav-top-notifications-link").click();
    }
  };

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/notifications").as("getNotifications");
    cy.route("PATCH", "/notifications/*").as("updateNotification");
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("POST", "/likes/*").as("createLike");
    cy.route("POST", "/comments/*").as("postComment");

    cy.database("find", "users").then((firstUser: any) => {
      user = firstUser;
      cy.loginByXstate(user.username);
    });
  });

  it("renders the list of notifications", function () {
    cy.wait("@getNotifications");

    navigateToNotifications();

    cy.getBySel("notifications-list").should("be.visible");
    cy.getBySelLike("notification-list-item").should("have.length", 9);
  });

  it("renders the notification badge count on navigation bar", function () {
    cy.wait("@getNotifications");

    cy.getBySel("nav-top-notifications-count").should("be.visible").and("contain", "9");
  });

  it("allows a user to dismiss a notification", function () {
    cy.wait("@getNotifications");

    navigateToNotifications();

    cy.getBySelLike("notification-mark-read").first().click();

    cy.wait("@updateNotification");

    cy.getBySelLike("notification-list-item").should("have.length", 8);
    cy.getBySel("nav-top-notifications-count").should("contain", "8");
  });

  it("renders an empty list of notifications", function () {
    cy.route("GET", "/notifications", { results: [] }).as("getNotifications");

    navigateToNotifications();

    cy.getBySel("notifications-list").should("not.exist");
    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Notifications");
  });

  it("renders a notification for a payment received", function () {
    cy.database("filter", "users", {}).then((users: any) => {
      const userB = users[1];

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.username, { force: true });
      cy.getBySel(`user-list-item-${userB.id}`).click({ force: true });
      cy.getBySel("transaction-create-amount-input").type("25");
      cy.getBySel("transaction-create-description-input").type("Payment for lunch");
      cy.getBySel("transaction-create-submit-payment").click();
      cy.wait("@createTransaction");

      cy.logoutByXstate();
      cy.loginByXstate(userB.username);

      navigateToNotifications();
      cy.wait("@getNotifications");

      cy.getBySelLike("notification-list-item")
        .first()
        .should("contain", `${user.firstName} ${user.lastName} received payment`);
    });
  });

  it("renders a notification for a payment request", function () {
    cy.database("filter", "users", {}).then((users: any) => {
      const userB = users[1];

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.username, { force: true });
      cy.getBySel(`user-list-item-${userB.id}`).click({ force: true });
      cy.getBySel("transaction-create-amount-input").type("40");
      cy.getBySel("transaction-create-description-input").type("Request for utilities");
      cy.getBySel("transaction-create-submit-request").click();
      cy.wait("@createTransaction");

      cy.logoutByXstate();
      cy.loginByXstate(userB.username);

      navigateToNotifications();
      cy.wait("@getNotifications");

      cy.getBySelLike("notification-list-item")
        .first()
        .should("contain", `${user.firstName} ${user.lastName} requested payment`);
    });
  });

  it("renders a notification for a transaction like", function () {
    cy.database("filter", "users", {}).then((users: any) => {
      const userB = users[1];

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.username, { force: true });
      cy.getBySel(`user-list-item-${userB.id}`).click({ force: true });
      cy.getBySel("transaction-create-amount-input").type("15");
      cy.getBySel("transaction-create-description-input").type("Coffee run");
      cy.getBySel("transaction-create-submit-payment").click();

      cy.wait("@createTransaction").then((xhr: any) => {
        const transactionId = xhr.response.body.transaction.id;
        cy.visit(`/transaction/${transactionId}`);

        cy.getBySelLike("like-button").click({ force: true });
        cy.wait("@createLike");

        cy.logoutByXstate();
        cy.loginByXstate(userB.username);

        navigateToNotifications();
        cy.wait("@getNotifications");

        cy.getBySelLike("notification-list-item")
          .first()
          .should("contain", `${user.firstName} ${user.lastName} liked a transaction`);
      });
    });
  });

  it("renders a notification for a transaction comment", function () {
    cy.database("filter", "users", {}).then((users: any) => {
      const userB = users[1];

      cy.getBySel("nav-top-new-transaction").click();
      cy.getBySel("user-list-search-input").type(userB.username, { force: true });
      cy.getBySel(`user-list-item-${userB.id}`).click({ force: true });
      cy.getBySel("transaction-create-amount-input").type("30");
      cy.getBySel("transaction-create-description-input").type("Groceries split");
      cy.getBySel("transaction-create-submit-payment").click();

      cy.wait("@createTransaction").then((xhr: any) => {
        const transactionId = xhr.response.body.transaction.id;
        cy.visit(`/transaction/${transactionId}`);

        cy.getBySelLike("comment-input").type("Thanks for splitting!{enter}");
        cy.wait("@postComment");

        cy.logoutByXstate();
        cy.loginByXstate(userB.username);

        navigateToNotifications();
        cy.wait("@getNotifications");

        cy.getBySelLike("notification-list-item")
          .first()
          .should("contain", `${user.firstName} ${user.lastName} commented on a transaction`);
      });
    });
  });
});
