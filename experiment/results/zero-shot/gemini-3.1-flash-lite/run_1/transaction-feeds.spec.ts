import { isMobile } from "../../support/utils";

describe("Transaction Feeds", () => {
  const users = [
    { username: "Katharina_Bernier", password: "s3cretpassword" },
    { username: "Myriam_Koss", password: "s3cretpassword" },
  ];

  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Navigation and Feed Switching", () => {
    beforeEach(() => {
      cy.loginByXstate(users[0].username);
    });

    it("should navigate between public, contacts, and personal feeds", () => {
      // Everyone (Public)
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
  });

  describe("Filtering", () => {
    beforeEach(() => {
      cy.loginByXstate(users[0].username);
    });

    it("should filter transactions by amount range", () => {
      cy.getBySel("nav-public-tab").click();
      
      // Set range 10 to 50
      cy.setTransactionAmountRange(10, 50);
      
      // Verify filter chip is visible
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: $10 - $50");
      
      // Clear filter
      cy.getBySel("transaction-list-filter-amount-clear-button").click();
      cy.getBySel("transaction-list-filter-amount-range-button").should("contain", "Amount: ALL");
    });

    it("should filter transactions by date range", () => {
      cy.getBySel("nav-public-tab").click();
      
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      const endDate = new Date();
      
      cy.pickDateRange(startDate, endDate);
      
      // Verify filter chip is visible
      cy.getBySel("transaction-list-filter-date-range-button").should("be.visible");
      
      // Clear filter
      cy.getBySel("transaction-list-filter-date-clear-button").click();
      cy.getBySel("transaction-list-filter-date-range-button").should("contain", "Date: ALL");
    });
  });

  describe("Pagination", () => {
    beforeEach(() => {
      cy.loginByXstate(users[0].username);
    });

    it("should load more transactions when scrolling or using pagination", () => {
      cy.getBySel("nav-public-tab").click();
      
      // Verify initial list
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 1);
      
      // Trigger next page via service
      cy.nextTransactionFeedPage("transactionFeedService", 2);
      
      // Verify more items loaded
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 5);
    });
  });

  describe("Mobile Responsiveness", () => {
    it("should show navigation drawer on mobile", () => {
      if (isMobile()) {
        cy.loginByXstate(users[0].username);
        cy.getBySel("sidenav-toggle").should("be.visible").click();
        cy.getBySel("sidenav-username").should("be.visible");
      }
    });
  });

  describe("Transaction Details", () => {
    it("should display correct transaction metadata", () => {
      cy.loginByXstate(users[0].username);
      cy.getBySel("nav-personal-tab").click();
      
      cy.getBySelLike("transaction-item")
        .first()
        .then(($el) => {
          const id = $el.attr("data-test")?.split("-").pop();
          cy.wrap($el).click();
          cy.location("pathname").should("include", `/transaction/${id}`);
          cy.getBySel("transaction-detail-header").should("be.visible");
        });
    });
  });
});
