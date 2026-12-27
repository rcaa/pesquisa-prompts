/// <reference types="cypress" />

describe("Transaction Feeds", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("Kathryn_Koss");
  });

  it("navigates between public, contacts, and personal transaction feeds", () => {
    // Everyone (Public)
    cy.visit("/");
    cy.getBySel("nav-public-tab").click();
    cy.location("pathname").should("equal", "/");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Friends (Contacts)
    cy.getBySel("nav-contacts-tab").click();
    cy.location("pathname").should("equal", "/contacts");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Mine (Personal)
    cy.getBySel("nav-personal-tab").click();
    cy.location("pathname").should("equal", "/personal");
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by amount range", () => {
    cy.visit("/personal");
    
    // Set amount range using custom command
    cy.setTransactionAmountRange(10, 50);

    // Assert filter chip is visible
    cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $1.00 - $5.00");
    
    // Verify list updates
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("filters transactions by date range", () => {
    cy.visit("/personal");

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);
    const endDate = new Date();

    cy.pickDateRange(startDate, endDate);

    // Assert filter chip is visible
    cy.getBySel("transaction-list-filter-date-range-button").should("be.visible");
    cy.getBySel("transaction-list-filter-date-clear-button").should("be.visible");
  });

  it("paginates through the transaction feed", () => {
    cy.visit("/");
    
    // Verify initial state
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);

    // Use custom command to trigger next page via XState service
    cy.nextTransactionFeedPage("transactionPublicService", 2);

    // Assert that we are on page 2 (or that more items loaded)
    cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
  });

  it("displays transaction details when clicking an item", () => {
    cy.visit("/personal");
    
    cy.getBySelLike("transaction-item")
      .first()
      .then(($el) => {
        const transactionId = $el.attr("data-test")?.replace("transaction-item-", "");
        cy.wrap($el).click();
        cy.location("pathname").should("include", `/transaction/${transactionId}`);
      });
  });

  it("handles responsive navigation drawer", () => {
    cy.viewport(375, 667); // Mobile viewport
    cy.visit("/");
    
    cy.getBySel("sidenav-toggle").should("be.visible").click();
    cy.getBySel("sidenav-username").should("be.visible");
    cy.getBySel("nav-personal-tab").should("be.visible");
  });
});
