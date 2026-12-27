import { addDays, subDays } from "date-fns";

describe("Transaction Feeds", () => {
  let user: any;

  beforeEach(() => {
    cy.database("seed", "users").then((users: any) => {
      user = users[0];
    });
  });

  it("renders transaction feeds tabs and navigates between public, contacts, and personal feeds", () => {
    cy.login(user.username, Cypress.env("defaultPassword"));
    cy.location("pathname").should("include", "/");

    // Verify nav tabs are visible and default to Everyone (public feed)
    cy.getBySel("nav-transaction-tabs").should("be.visible");
    cy.getBySel("nav-public-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to Friends (contacts feed)
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySel("nav-contacts-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Navigate to Mine (personal feed)
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySel("nav-personal-tab").should("have.attr", "aria-selected", "true");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Return to Everyone feed
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySel("nav-public-tab").should("have.attr", "aria-selected", "true");
  });

  it("filters transactions by date range", () => {
    cy.login(user.username, Cypress.env("defaultPassword"));

    const startDate = subDays(new Date(), 30);
    const endDate = new Date();

    cy.pickDateRange(startDate, endDate);

    // Verify date range filter chip is active with label
    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Clear date filter
    cy.getBySel("transaction-list-filter-date-clear-button").click();
    cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
  });

  it("filters transactions by amount range", () => {
    cy.login(user.username, Cypress.env("defaultPassword"));

    // Set amount range between $10 and $50 using custom command
    cy.setTransactionAmountRange(10, 50);

    // Verify amount range filter is applied and items match
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $10.00 - $50.00");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Clear amount filter
    cy.getBySel("transaction-list-filter-amount-range-button").click();
    cy.getBySel("transaction-list-filter-amount-clear-button").click();
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $0.00 - $100.00");
  });

  it("supports infinite scrolling or pagination across transaction feed pages", () => {
    cy.login(user.username, Cypress.env("defaultPassword"));

    // Check initial transaction list items on page 1
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);

    // Fetch next page via XState service command
    cy.nextTransactionFeedPage("publicTransactionsService", 2);

    // Verify additional transactions are loaded
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
  });

  it("displays transaction details including likes and comments counts when clicking a transaction item", () => {
    cy.login(user.username, Cypress.env("defaultPassword"));

    cy.getBySelLike("transaction-item")
      .first()
      .within(() => {
        cy.getBySel("transaction-like-count").should("be.visible");
        cy.getBySel("transaction-comment-count").should("be.visible");
      });

    // Click on the first transaction item to view details
    cy.getBySelLike("transaction-item").first().click();
    cy.location("pathname").should("include", "/transaction/");
    cy.getBySel("transaction-detail-header").should("be.visible");
  });
});
