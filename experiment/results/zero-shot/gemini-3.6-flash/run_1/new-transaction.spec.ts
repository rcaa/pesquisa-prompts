describe("New Transaction", () => {
  let ctx: {
    authenticatedUser: any;
    contact: any;
  } = {} as any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.database("find", "users", { username: "bhavanm" }).then((user: any) => {
      ctx.authenticatedUser = user;
    });

    cy.database("find", "users", { username: "ashton.kole" }).then((user: any) => {
      ctx.contact = user;
    });

    cy.loginByApi("bhavanm");
  });

  it("navigates to new transaction screen and searches for a contact", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact.email);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).should("be.visible");

    cy.getBySel("user-list-search-input").clear().type(ctx.contact.phoneNumber);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).should("be.visible");
  });

  it("submits a payment transaction", () => {
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");

    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("45");
    cy.getBySel("transaction-create-description-input").type("Dinner and drinks");

    cy.getBySel("transaction-create-submit-payment").click();

    cy.wait("@createTransaction").its("status").should("eq", 200);

    cy.contains("Paid $45.00 for Dinner and drinks").should("be.visible");
    cy.getBySel("new-transaction-return-to-transactions").should("be.visible");
    cy.getBySel("new-transaction-create-another-transaction").should("be.visible");

    cy.getBySel("new-transaction-return-to-transactions").click();
    cy.location("pathname").should("eq", "/");
  });

  it("submits a request transaction", () => {
    cy.server();
    cy.route("POST", "/transactions").as("createTransaction");

    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.lastName);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-amount-input").type("20");
    cy.getBySel("transaction-create-description-input").type("Concert tickets split");

    cy.getBySel("transaction-create-submit-request").click();

    cy.wait("@createTransaction").its("status").should("eq", 200);

    cy.contains("Requested $20.00 for Concert tickets split").should("be.visible");

    cy.getBySel("new-transaction-create-another-transaction").click();
    cy.location("pathname").should("eq", "/transaction/new");
    cy.getBySel("user-list-search-input").should("be.visible");
  });

  it("displays validation errors when transaction inputs are invalid or missing", () => {
    cy.visit("/transaction/new");

    cy.getBySel("user-list-search-input").type(ctx.contact.firstName);
    cy.getBySel(`user-list-item-${ctx.contact.id}`).click();

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").focus().blur();
    cy.contains("Please enter a valid amount").should("be.visible");

    cy.getBySel("transaction-create-description-input").focus().blur();
    cy.contains("Please enter a note").should("be.visible");

    cy.getBySel("transaction-create-submit-request").should("be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("be.disabled");

    cy.getBySel("transaction-create-amount-input").type("15");
    cy.getBySel("transaction-create-description-input").type("Coffee");

    cy.getBySel("transaction-create-submit-request").should("not.be.disabled");
    cy.getBySel("transaction-create-submit-payment").should("not.be.disabled");
  });
});
