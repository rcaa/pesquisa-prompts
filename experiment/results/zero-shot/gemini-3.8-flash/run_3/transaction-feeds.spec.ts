import { User } from "../../../src/models";
import { isMobile } from "../../support/utils";

describe("Transaction Feed", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.database("find", "users").then((user: User) => {
      ctx.authenticatedUser = user;

      cy.loginByXstate(ctx.authenticatedUser.username);
    });

    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
  });

  describe("App Layout and Navigation Drawer", function () {
    it("toggles navigation drawer", function () {
      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
        cy.getBySel("sidenav-username").should("be.visible");
        cy.getBySel("sidenav-toggle").click({ force: true });
        cy.getBySel("sidenav-username").should("not.be.visible");
      } else {
        cy.getBySel("sidenav-toggle").click();
        cy.getBySel("sidenav-username").should("not.be.visible");
        cy.getBySel("sidenav-toggle").click();
        cy.getBySel("sidenav-username").should("be.visible");
      }
    });
  });

  describe("Transaction Feeds Browsing and Pagination", function () {
    it("renders and paginates everyone's (public) transaction feed", function () {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.nextTransactionFeedPage("publicTransactionService", 2);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });

    it("renders and paginates friends' (contacts) transaction feed", function () {
      cy.getBySel("nav-contacts-tab").click();
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.nextTransactionFeedPage("contactsTransactionService", 2);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });

    it("renders and paginates personal transaction feed", function () {
      cy.getBySel("nav-personal-tab").click();
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

      cy.nextTransactionFeedPage("personalTransactionService", 2);
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });
  });

  describe("Transaction Item Details Navigation", function () {
    it("navigates to transaction detail when a transaction item is clicked", function () {
      cy.getBySelLike("transaction-item")
        .first()
        .click();

      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("transaction-detail-header").should("be.visible");
    });
  });

  describe("Transaction Feed Filters", function () {
    it("filters transactions by date range and clears the filter", function () {
      cy.getBySelLike("transaction-item")
        .first()
        .invoke("attr", "data-test")
        .then((dataTest) => {
          const transactionId = dataTest!.replace("transaction-item-", "");

          cy.database("find", "transactions", { id: transactionId }).then((transaction: any) => {
            const date = new Date(transaction.createdAt);
            const startDate = new Date(date.getFullYear(), date.getMonth(), 1);
            const endDate = new Date(date.getFullYear(), date.getMonth(), 28);

            cy.pickDateRange(startDate, endDate);
            cy.getBySelLike("filter-date-range-button").should("not.contain", "Date: ALL");
            cy.getBySel(`transaction-item-${transactionId}`).should("be.visible");

            cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });
            cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
          });
        });
    });

    it("filters transactions by amount range and clears the filter", function () {
      cy.setTransactionAmountRange(50, 550);
      cy.getBySel("transaction-list-filter-amount-range-text").should("be.visible");

      cy.getBySel("transaction-list-filter-amount-clear-button").click({ force: true });
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount:");
    });

    it("filters transactions by both date range and amount range", function () {
      cy.getBySelLike("transaction-item")
        .first()
        .invoke("attr", "data-test")
        .then((dataTest) => {
          const transactionId = dataTest!.replace("transaction-item-", "");

          cy.database("find", "transactions", { id: transactionId }).then((transaction: any) => {
            const date = new Date(transaction.createdAt);
            const startDate = new Date(date.getFullYear(), date.getMonth(), 1);
            const endDate = new Date(date.getFullYear(), date.getMonth(), 28);

            cy.pickDateRange(startDate, endDate);
            cy.getBySelLike("filter-date-range-button").should("not.contain", "Date: ALL");

            cy.setTransactionAmountRange(50, 550);
            cy.getBySel("transaction-list-filter-amount-range-text").should("be.visible");

            cy.getBySel("transaction-list-filter-amount-clear-button").click({ force: true });
            cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });

            cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
            cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount:");
          });
        });
    });

    it("shows empty state when no transactions match date filter", function () {
      const startDate = new Date("2000-01-01");
      const endDate = new Date("2000-01-28");

      cy.pickDateRange(startDate, endDate);
      cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Transactions");

      cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  describe("Transaction Filters - Mobile Viewport", function () {
    beforeEach(function () {
      cy.viewport("iphone-6");
    });

    it("opens and closes date range filter drawer on mobile", function () {
      cy.getBySelLike("filter-date-range-button").click({ force: true });
      cy.getBySel("date-range-filter-drawer").should("be.visible");
      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes amount range filter drawer on mobile", function () {
      cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
      cy.getBySel("amount-range-filter-drawer").should("be.visible");
      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
