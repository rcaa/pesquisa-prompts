/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "Heath93" }).then((user) => {
      currentUser = user;
      cy.loginByXstate(currentUser.username);
    });
  });

  describe("Feed Navigation", () => {
    it("displays the public transaction feed by default on the Everyone tab", () => {
      cy.location("pathname").should("equal", "/");
      cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to the contacts transaction feed on the Friends tab", () => {
      cy.getBySel("nav-contacts-tab").click();

      cy.location("pathname").should("equal", "/contacts");
      cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to the personal transaction feed on the Mine tab", () => {
      cy.getBySel("nav-personal-tab").click();

      cy.location("pathname").should("equal", "/personal");
      cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");
      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
    });

    it("navigates to transaction detail page when a transaction item is clicked", () => {
      cy.getBySelLike("transaction-item")
        .first()
        .click();

      cy.location("pathname").should("match", /\/transaction\/[A-Za-z0-9_-]+/);
    });
  });

  describe("Transaction Filtering", () => {
    it("filters transactions by date range and resets the filter", () => {
      const startDate = new Date(2020, 0, 1);
      const endDate = new Date(2020, 0, 31);

      cy.pickDateRange(startDate, endDate);

      cy.getBySel("transaction-list-filter-date-clear-button")
        .should("be.visible")
        .click();

      cy.getBySel("transaction-list-filter-date-range-button").should(
        "contain",
        "Date: ALL"
      );
    });

    it("filters transactions by amount range and clears the filter", () => {
      cy.setTransactionAmountRange(200, 800);

      cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

      cy.getBySel("transaction-list-filter-amount-clear-button").click();

      cy.getBySel("transaction-list-filter-amount-range-button").should(
        "contain",
        "Amount: $0 - $1,000"
      );
    });
  });

  describe("Feed Pagination", () => {
    it("fetches the next page of public transactions", () => {
      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;

        cy.nextTransactionFeedPage("publicTransactionService", 2);

        cy.getBySelLike("transaction-item").should(
          "have.length.greaterThan",
          initialCount
        );
      });
    });

    it("fetches the next page of contacts transactions", () => {
      cy.getBySel("nav-contacts-tab").click();

      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;

        cy.nextTransactionFeedPage("contactsTransactionService", 2);

        cy.getBySelLike("transaction-item").should(
          "have.length.greaterThan",
          initialCount
        );
      });
    });

    it("fetches the next page of personal transactions", () => {
      cy.getBySel("nav-personal-tab").click();

      cy.getBySelLike("transaction-item").then(($items) => {
        const initialCount = $items.length;

        cy.nextTransactionFeedPage("personalTransactionService", 2);

        cy.getBySelLike("transaction-item").should(
          "have.length.greaterThan",
          initialCount
        );
      });
    });
  });
});
