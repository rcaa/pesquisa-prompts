/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", {}).then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("renders the public feed (Everyone) by default with transaction items", () => {
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("navigates between Everyone, Friends, and Mine transaction feeds", () => {
    // Navigate to Friends (Contacts) feed
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);

    // Navigate to Mine (Personal) feed
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySel("nav-personal-tab").should("have.class", "Mui-selected");

    // Navigate back to Everyone (Public) feed
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("match", /\/(public)?$/);
    cy.getBySel("nav-public-tab").should("have.class", "Mui-selected");
    cy.getBySelLike("transaction-item").should("have.length.at.least", 1);
  });

  it("filters transactions by amount range and clears the filter", () => {
    cy.setTransactionAmountRange(100, 500);

    cy.getBySel("transaction-list-filter-amount-range-text").should(
      "contain",
      "$10 - $50"
    );

    cy.getBySel("transaction-list-filter-amount-clear-button").click();

    cy.getBySel("transaction-list-filter-amount-range-text").should(
      "contain",
      "$0 - $100"
    );
  });

  it("filters transactions by date range and clears the date filter", () => {
    const startDate = new Date("2020-01-01");
    const endDate = new Date("2020-01-15");

    cy.pickDateRange(startDate, endDate);

    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");

    cy.getBySel("transaction-list-filter-date-clear-button").click();

    cy.getBySel("transaction-list-filter-date-clear-button").should("not.exist");
    cy.getBySel("transaction-list-filter-date-range-button").should(
      "contain",
      "Date: ALL"
    );
  });

  it("fetches additional transactions when requesting the next page", () => {
    cy.getBySelLike("transaction-item").then(($items) => {
      const initialCount = $items.length;

      cy.nextTransactionFeedPage("publicTransactionService", 2);

      cy.getBySelLike("transaction-item").should(
        "have.length.greaterThan",
        initialCount
      );
    });
  });
});
