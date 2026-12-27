describe("New Transaction", () => {
  const ctx: {
    authenticatedUser?: any;
    receiverUser?: any;
  } = {};

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "Heath93" }).then((user: any) => {
      ctx.authenticatedUser = user;
    });

    cy.database("find", "users", { username: "Kathleen2" }).then((user: any) => {
      ctx.receiverUser = user;
    });

    cy.loginByApi("Heath93");
    cy.visit("/transaction/new");
  });

  it("navigates to step one and searches for contact by first name, last name, or username", () => {
    // Search by first name
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).should("be.visible");
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).contains(
      `${ctx.receiverUser.firstName} ${ctx.receiverUser.lastName}`
    );

    // Search by username
    cy.getBySel("user-list-search-input").clear().type(ctx.receiverUser.username);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).should("be.visible");
  });

  it("submits a payment transaction", () => {
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("50");
    cy.getBySel("transaction-create-description-input").type("Fancy Dinner");

    cy.getBySel("transaction-create-submit-payment").click();

    cy.contains("Paid $50.00 for Fancy Dinner").should("be.visible");
  });

  it("submits a request transaction", () => {
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("30");
    cy.getBySel("transaction-create-description-input").type("Movie Ticket");

    cy.getBySel("transaction-create-submit-request").click();

    cy.contains("Requested $30.00 for Movie Ticket").should("be.visible");
  });

  it("validates input fields for amount and description", () => {
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).click();

    // Verify buttons are disabled initially
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Touch amount input and blur to trigger validation error
    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.getBySel("transaction-create-form").should("contain", "Please enter a valid amount");

    // Touch description input and blur to trigger validation error
    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.getBySel("transaction-create-form").should("contain", "Please enter a note");

    // Verify buttons remain disabled when fields are invalid
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");
    cy.getBySel("transaction-create-submit-request").should("be.disabled");

    // Provide valid values and verify submit buttons become enabled
    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Coffee");

    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
  });

  it("allows creating another transaction after completing one", () => {
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("25");
    cy.getBySel("transaction-create-description-input").type("Lunch");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.contains("Paid $25.00 for Lunch").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();

    // Verify returning to contact selection step
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("navigates back to the main transactions feed after completing a transaction", () => {
    cy.getBySel("user-list-search-input").type(ctx.receiverUser.firstName);
    cy.getBySel(`user-list-item-${ctx.receiverUser.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("40");
    cy.getBySel("transaction-create-description-input").type("Concert Ticket");
    cy.getBySel("transaction-create-submit-payment").click();

    cy.getBySel("new-transaction-return-to-transactions").click();

    cy.location("pathname").should("eq", "/");
  });
});
