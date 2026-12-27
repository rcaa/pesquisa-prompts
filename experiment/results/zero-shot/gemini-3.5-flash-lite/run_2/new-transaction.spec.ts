import { User } from "../../../src/models";

describe("New Transaction", () => {
  let user: User;
  let contact: User;

  beforeEach(() => {
    cy.database("seed", "users").then(() => {
      cy.database("find", "users", { username: "devon.becker" }).then((u: User) => {
        user = u;
        cy.database("find", "users", { username: "katelin.lungo" }).then((c: User) => {
          contact = c;
          cy.loginByXstate(user.username);
        });
      });
    });
  });

  it("navigates to new transaction, searches for a user, selects them, fills amount and description, and submits a payment", () => {
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    // Navigate to New Transaction via sidebar or direct link
    cy.getBySel("nav-top-new-transaction").click();
    cy.url().should("include", "/transaction/new");

    // Step 1: Search and select contact
    cy.getBySel("user-list-search-input").type(contact.firstName, { delay: 100 });
    cy.getBySelLike(`user-list-item-${contact.id}`).should("be.visible").click();

    // Step 2: Fill out payment details
    cy.getBySel("transaction-create-amount-input").type("35.00");
    cy.getBySel("transaction-create-description-input").type("Dinner on Saturday");

    // Submit payment
    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").then((xhr: any) => {
      expect(xhr.status).to.eq(200);
      expect(xhr.response.body.transaction.amount).to.eq(3500);
      expect(xhr.response.body.transaction.description).to.eq("Dinner on Saturday");
      expect(xhr.response.body.transaction.senderId).to.eq(user.id);
      expect(xhr.response.body.transaction.receiverId).to.eq(contact.id);
      expect(xhr.response.body.transaction.transactionType).to.eq("payment");
    });

    // Step 3: Verify success confirmation screen
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    // Return to transactions feed and verify transaction appears
    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySelLike("transaction-item").should("contain", "Dinner on Saturday");
  });

  it("submits a request transaction successfully", () => {
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");

    cy.visit("/transaction/new");

    // Step 1: Select contact directly
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    // Step 2: Fill out request details
    cy.getBySel("transaction-create-amount-input").type("120.50");
    cy.getBySel("transaction-create-description-input").join ? cy.getBySel("transaction-create-description-input").type("Electric bill split") : cy.getBySel("transaction-create-description-input").type("Electric bill split");

    // Submit request
    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction").then((xhr: any) => {
      expect(xhr.status).to.eq(200);
      expect(xhr.response.body.transaction.amount).to.eq(12050);
      expect(xhr.response.body.transaction.description).to.eq("Electric bill split");
      expect(xhr.response.body.transaction.transactionType).to.eq("request");
    });

    // Step 3: Verify success message/screen for request
    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.url().should("include", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("validates required fields on step two and disables submission buttons when invalid", () => {
    cy.visit("/transaction/new");

    // Step 1: Select contact
    cy.getBySelLike(`user-list-item-${contact.id}`).click();

    // Step 2: Form should have disabled action buttons initially due to empty fields
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Type amount only
    cy.getBySel("transaction-create-amount-input").type("50.00");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Clear amount and type description only
    cy.getBySel("transaction-create-amount-input").clear();
    cy.getBySel("transaction-create-description-input").type("Groceries");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Provide both amount and description to enable actions
    cy.getBySel("transaction-create-amount-input").type("50.00");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });
});
