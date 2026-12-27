describe("Bank Accounts", () => {
  let user: any;

  beforeEach(() => {
    cy.database("find", "users").then((u: any) => {
      user = u;
    });
    cy.task("db:seed");
  });

  it("displays bank accounts list for the logged-in user", () => {
    cy.loginByXstate(user.username);
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.database("filter", "bankAccounts", { userId: user.id }).then((bankAccounts: any[]) => {
      cy.getBySelLike("bankaccount-list-item").should("have.length", bankAccounts.length);
      bankAccounts.forEach((account) => {
        cy.getBySel(`bankaccount-list-item-${account.id}`).should("contain", account.bankName);
      });
    });
  });

  it("shows empty state when no bank accounts exist", () => {
    cy.database("filter", "bankAccounts", { userId: user.id }).then((bankAccounts: any[]) => {
      bankAccounts.forEach((account) => {
        cy.request("DELETE", `${Cypress.env("apiUrl")}/bankAccounts/${account.id}`);
      });
    });

    cy.loginByXstate(user.username);
    cy.visit("/bankaccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });

  it("validates bank account form inputs and enables submission upon valid data", () => {
    cy.loginByXstate(user.username);
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid bankName length
    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fix bankName
    cy.getBySel("bankaccount-bankName-input").clear().type("Valid Bank");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("successfully creates a new bank account and displays it in the list", () => {
    cy.loginByXstate(user.username);
    cy.visit("/bankaccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Super Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("12345678901");
    cy.getBySel("bankaccount-submit").click();

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "Super Bank");
  });

  it("successfully deletes (soft-deletes) an existing bank account", () => {
    cy.database("find", "bankAccounts", { userId: user.id }).then((bankAccount: any) => {
      cy.loginByXstate(user.username);
      cy.visit("/bankaccounts");

      cy.getBySel(`bankaccount-list-item-${bankAccount.id}`)
        .find("[data-test=bankaccount-delete]")
        .click();

      cy.getBySel(`bankaccount-list-item-${bankAccount.id}`).should("contain", "(Deleted)");
    });
  });
});
