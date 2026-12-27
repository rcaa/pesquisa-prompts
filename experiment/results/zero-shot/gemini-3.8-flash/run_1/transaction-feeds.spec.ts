import { User } from "../../../src/models";

describe("Transaction Feed", function () {
  const ctx: any = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/transactions*").as("personalTransactions");
    cy.route("GET", "/transactions/contacts*").as("contactsTransactions");
    cy.route("GET", "/transactions/public*").as("publicTransactions");

    cy.database("find", "users").then((user: User) => {
      ctx.user = user;

      return cy.loginByXstate(ctx.user.username);
    });
  });

  describe("Feed Navigation", function () {
    it("renders the public feed by default and navigates between public, contacts, and personal feeds", function () {
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");
      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");
      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

      cy.getBySel("nav-public-tab").click();
      cy.wait("@publicTransactions");
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("navigates to transaction detail when a transaction item is clicked", function () {
      cy.getBySelLike("transaction-item")
        .first()
        .click();

      cy.location("pathname").should("match", /\/transaction\/[a-zA-Z0-9_-]+/);
      cy.getBySel("transaction-detail-header").should("be.visible");
    });
  });

  describe("Feed Pagination", function () {
    it("paginates public transaction feed", function () {
      cy.getBySelLike("transaction-item").should("have.length", 10);

      cy.nextTransactionFeedPage("publicTransactionService", 2);
      cy.wait("@publicTransactions");

      cy.getBySelLike("transaction-item").should("have.length", 20);
    });

    it("paginates contacts transaction feed", function () {
      cy.getBySel("nav-contacts-tab").click();
      cy.wait("@contactsTransactions");

      cy.getBySelLike("transaction-item").should("have.length", 10);

      cy.nextTransactionFeedPage("contactsTransactionService", 2);
      cy.wait("@contactsTransactions");

      cy.getBySelLike("transaction-item").should("have.length", 20);
    });

    it("paginates personal transaction feed", function () {
      cy.getBySel("nav-personal-tab").click();
      cy.wait("@personalTransactions");

      cy.getBySelLike("transaction-item").should("have.length", 10);

      cy.nextTransactionFeedPage("personalTransactionService", 2);
      cy.wait("@personalTransactions");

      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 10);
    });
  });

  describe("Date Range Filtering", function () {
    it("does not show date range clear button if no date range is selected", function () {
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
      cy.getBySel("transaction-list-filter-date-clear-button").should("not.exist");
    });

    it("filters transaction feeds by date range and shows empty state when no transactions match", function () {
      const startDate = new Date(2014, 0, 1);
      const endDate = new Date(2014, 0, 31);

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
      cy.contains("Date: Jan, 1 2014 - Jan, 31 2014").should("be.visible");

      cy.getBySelLike("transaction-item").should("not.exist");
      cy.getBySel("empty-list-header").should("contain", "No Transactions");
    });

    it("clears date range filter and restores transactions", function () {
      const startDate = new Date(2014, 0, 1);
      const endDate = new Date(2014, 0, 31);

      cy.pickDateRange(startDate, endDate);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-date-clear-button").should("not.exist");
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  describe("Amount Range Filtering", function () {
    it("filters transaction feeds by amount range", function () {
      cy.setTransactionAmountRange(50, 550);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-text").should(
        "contain",
        "Amount Range: $50 - $550"
      );
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $50 - $550"
      );
    });

    it("clears amount range filter", function () {
      cy.setTransactionAmountRange(50, 550);
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.wait("@publicTransactions");

      cy.getBySel("transaction-list-filter-amount-range-text").should(
        "contain",
        "Amount Range: $0 - $1,000"
      );
      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });
  });

  describe("Mobile Viewport Navigation and Filter Drawer Behavior", function () {
    beforeEach(function () {
      cy.viewport("iphone-6");
    });

    it("toggles the navigation drawer on mobile", function () {
      cy.getBySel("sidenav-drawer").should("not.be.visible");

      cy.getBySel("sidenav-toggle").click();
      cy.getBySel("sidenav-drawer").should("be.visible");
      cy.getBySel("sidenav-username").should("contain", ctx.user.username);

      cy.getBySel("sidenav-toggle").click({ force: true });
      cy.getBySel("sidenav-drawer").should("not.be.visible");
    });

    it("opens and closes the date range filter drawer on mobile", function () {
      cy.getBySel("transaction-list-filter-date-range-button").click();
      cy.getBySel("date-range-filter-drawer").should("be.visible");

      cy.getBySel("date-range-filter-drawer-close").click();
      cy.getBySel("date-range-filter-drawer").should("not.be.visible");
    });

    it("opens and closes the amount range filter drawer on mobile", function () {
      cy.getBySel("transaction-list-filter-amount-range-button").click();
      cy.getBySel("amount-range-filter-drawer").should("be.visible");

      cy.getBySel("amount-range-filter-drawer-close").click();
      cy.getBySel("amount-range-filter-drawer").should("not.be.visible");
    });
  });
});
