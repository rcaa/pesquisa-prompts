describe("New Transaction", () => {
  const ctx: { authenticatedUser?: any; targetUser?: any } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      ctx.authenticatedUser = user;
      cy.loginByApi(ctx.authenticatedUser.username);
    });

    cy.database("find", "users", { username: "Edgar9" }).then((user: any) => {
      ctx.targetUser = user;
    });
  });

  it("navigates to step one and allows searching for a contact", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.targetUser.firstName);
    cy.getBySel(`user-list-item-${ctx.targetUser.id}`).should("be.visible");
    cy.getBySel(`user-list-item-${ctx.targetUser.id}`).contains(
      `${ctx.targetUser.firstName} ${ctx.targetUser.lastName}`
    );
  });

  it("submits a payment transaction and returns to the main transaction feed", () => {
    cy.visit("/transaction/new");

    // Step 1: Select contact
    cy.getBySel("user-list-search-input").type(ctx.targetUser.firstName);
    cy.getBySel(`user-list-item-${ctx.targetUser.id}`).click();

    // Step 2: Fill payment details
    cy.getBySel("transaction-create-form").should("be.visible");
    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Dinner split");
    cy.getBySel("transaction-create-submit-payment").click();

    // Step 3: Confirmation and Return
    cy.contains(`Paid $50.00 for Dinner split`).should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.location("pathname").should("equal", "/");
  });

  it("submits a request transaction and allows creating another transaction", () => {
    cy.visit("/transaction/new");

    // Step 1: Select contact
    cy.getBySel("user-list-search-input").type(ctx.targetUser.firstName);
    cy.getBySel(`user-list-item-${ctx.targetUser.id}`).click();

    // Step 2: Fill request details
    cy.getBySel("transaction-create-form").should("be.visible");
    cy.getBySel("transaction-create-amount-input").type("35");
    cy.getBySel("transaction-create-description-input").type("Movie tickets");
    cy.getBySel("transaction-create-submit-request").click();

    // Step 3: Confirmation and Reset
    cy.contains(`Requested $35.00 for Movie tickets`).should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").click();

    // Verify reset to Step 1
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("displays form validation errors when inputs are invalid", () => {
    cy.visit("/transaction/new");

    cy.getBySel(`user-list-item-${ctx.targetUser.id}`).click();
    cy.getBySel("transaction-create-form").should("be.visible");

    // Verify submit buttons are disabled when fields are empty
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch inputs to trigger validation messages
    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.getBySel("transaction-create-description-input").focus().blur();

    cy.contains("Please enter a valid amount").should("be.visible");
    cy.contains("Please enter a note").should("be.visible");

    // Submit buttons remain disabled
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");
  });

  it("displays an empty state or hides non-matching contacts when searching", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type("nonexistentusersearch12345");
    cy.getBySelLike("user-list-item-").should("not.exist");
  });
});
