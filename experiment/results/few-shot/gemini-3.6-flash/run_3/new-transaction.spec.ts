/// <reference types="cypress" />

describe("New Transaction", () => {
  const ctx: {
    authenticatedUser: any;
    contactUser: any;
  } = {} as any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");
    cy.route("GET", "/users*").as("getUsers");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      ctx.authenticatedUser = user;
    });

    cy.database("find", "users", { username: "Devon_Becker" }).then((user: any) => {
      ctx.contactUser = user;
    });

    cy.loginByXstate("Katharina_Bernier");
  });

  it("navigates to new transaction screen and searches for a contact by name, email, or phone", () => {
    cy.visit("/transaction/new");

    // Search by first name
    cy.getBySel("user-list-search-input").type(ctx.contactUser.firstName);
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .contains(ctx.contactUser.firstName);

    // Search by email
    cy.getBySel("user-list-search-input").clear().type(ctx.contactUser.email);
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .contains(ctx.contactUser.email);

    // Search by phone number
    cy.getBySel("user-list-search-input").clear().type(ctx.contactUser.phoneNumber);
    cy.getBySelLike("user-list-item")
      .should("have.length.at.least", 1)
      .contains(ctx.contactUser.phoneNumber);
  });

  it("displays form validation errors and keeps submit buttons disabled when inputs are invalid", () => {
    cy.visit("/transaction/new");

    // Select contact
    cy.getBySel("user-list-search-input").type(ctx.contactUser.firstName);
    cy.getBySel(`user-list-item-${ctx.contactUser.id}`).click();

    // Verify submit buttons are disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch description field without filling amount
    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    // Type amount and leave note empty
    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    // Clear amount and fill note
    cy.getBySel("transaction-create-amount-input").clear().blur();
    cy.contains("Please enter a valid amount").should("be.visible");
    cy.getBySel("transaction-create-description-input").type("Coffee");

    // Submit buttons remain disabled
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("creates a new payment transaction and returns to transactions feed", () => {
    cy.visit("/transaction/new");

    // Select contact
    cy.getBySel("user-list-search-input").type(ctx.contactUser.firstName);
    cy.getBySel(`user-list-item-${ctx.contactUser.id}`).click();

    // Fill out payment details
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Dinner with friends");

    // Submit payment
    cy.getBySel("transaction-create-submit-payment").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    // Verify confirmation step
    cy.contains("Paid $50.00 for Dinner with friends").should("be.visible");

    // Return to main transactions feed
    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("equal", "/");
  });

  it("creates a new request transaction and allows creating another transaction", () => {
    cy.visit("/transaction/new");

    // Select contact
    cy.getBySel("user-list-search-input").type(ctx.contactUser.firstName);
    cy.getBySel(`user-list-item-${ctx.contactUser.id}`).click();

    // Fill out request details
    cy.getBySel("transaction-create-amount-input").type("75");
    cy.getBySel("transaction-create-description-input").type("Electric bill split");

    // Submit request
    cy.getBySel("transaction-create-submit-request").click();
    cy.wait("@createTransaction").its("status").should("equal", 200);

    // Verify confirmation step
    cy.contains("Requested $75.00 for Electric bill split").should("be.visible");

    // Reset workflow to create another transaction
    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.getBySel("user-list-search-input").should("be.visible");
  });
});
