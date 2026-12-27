import { isMobile } from "../../support/utils";

describe("Transaction Feeds", () => {
  const seededUsername = "heath.botosh";
  const seededPassword = "s3cretPassword";

  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate(seededUsername, seededPassword);
  });

  it("renders public, contacts, and personal transaction feeds and allows navigation", () => {
    // Public feed (Everyone tab is default on '/')
    cy.url().should("include", "/");
    cy.getBySel("nav-public-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to Contacts (Friends tab)
    cy.getBySel("nav-contacts-tab").click();
    cy.url().should("include", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("exist");

    // Navigate to Personal (Mine tab)
    cy.getBySel("nav-personal-tab").click();
    cy.url().should("include", "/personal");
    cy.getBySel("nav-personal-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("exist");

    // Return to Public feed
    cy.getBySel("nav-public-tab").click();
    cy.url().should("not.include", "/contacts");
    cy.url().should("not.include", "/personal");
  });

  it("filters transactions by amount range", () => {
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Apply amount range filter using custom command
    cy.setTransactionAmountRange(10, 50);

    // Verify filter chip updates and transaction list responds
    cy.getBySel("transaction-list-filter-amount-range-button").should(
      "contain",
      "Amount:"
    );
    cy.getBySelLike("transaction-item").should("exist");

    // Clear or verify amount range filter elements
    cy.getBySel("transaction-list-filter-amount-range-button").click({ force: true });
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").should(
      "contain",
      "Amount: $0.00 - $100.00"
    );
  });

  it("filters transactions by date range", () => {
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    const startDate = new Date(2020, 3, 1);
    const endDate = new Date(2020, 3, 30);

    cy.pickDateRange(startDate, endDate);

    cy.getBySel("transaction-list-filter-date-range-button").should(
      "contain",
      "Date:"
    );
    cy.getBySelLike("transaction-item").should("exist");

    // Clear date range filter
    cy.getBySel("transaction-list-filter-date-clear-button").click({ force: true });
    cy.getBySel("transaction-list-filter-date-range-button").should(
      "contain",
      "Date: ALL"
    );
  });

  it("displays transaction metadata including likes, comments, and navigates to details", () => {
    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
      });

    // Click on the first transaction item to view details
    cy.getBySelLike("transaction-item").first().click();
    cy.url().should("include", "/transaction/");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });
});
